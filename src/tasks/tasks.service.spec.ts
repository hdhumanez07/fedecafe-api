/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { Task } from './entities/task.entity';
import { Priority, PriorityLevel } from './entities/priority.entity';
import { Status, StatusType } from './entities/status.entity';

describe('TasksService', () => {
  let service: TasksService;
  let taskRepository: Repository<Task>;
  let priorityRepository: Repository<Priority>;
  let statusRepository: Repository<Status>;

  const mockTask = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    name: 'Test Task',
    description: 'Test Description',
    beginDate: null,
    endDate: null,
    duration: 15,
    priority: {
      id: 'priority-id',
      name: PriorityLevel.URGENTE,
      description: 'Urgente',
      tasks: [],
    },
    priorityId: 'priority-id',
    status: {
      id: 'status-id',
      name: StatusType.INICIADA,
      description: 'Iniciada',
      tasks: [],
    },
    statusId: 'status-id',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as unknown as Task;

  const mockPriority: Priority = {
    id: 'priority-id',
    name: PriorityLevel.URGENTE,
    description: 'Tareas urgentes',
    tasks: [],
  };

  const mockStatus: Status = {
    id: 'status-id',
    name: StatusType.INICIADA,
    description: 'Tarea iniciada',
    tasks: [],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: getRepositoryToken(Task),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
            findOne: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
            createQueryBuilder: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Priority),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Status),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
    taskRepository = module.get<Repository<Task>>(getRepositoryToken(Task));
    priorityRepository = module.get<Repository<Priority>>(
      getRepositoryToken(Priority),
    );
    statusRepository = module.get<Repository<Status>>(
      getRepositoryToken(Status),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a new task', async () => {
      const createTaskDto = {
        name: 'New Task',
        description: 'New Description',
        duration: 20,
        priorityId: 'priority-id',
        statusId: 'status-id',
      };

      jest.spyOn(taskRepository, 'create').mockReturnValue(mockTask);
      jest.spyOn(taskRepository, 'save').mockResolvedValue(mockTask);
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(mockTask);

      const result = await service.create(createTaskDto);

      expect(result).toEqual(mockTask);
      expect(taskRepository.create).toHaveBeenCalledWith(createTaskDto);
      expect(taskRepository.save).toHaveBeenCalledWith(mockTask);
      expect(taskRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockTask.id },
        relations: ['priority', 'status'],
      });
    });
  });

  describe('findAll', () => {
    it('should return an array of tasks', async () => {
      const tasks = [mockTask];
      jest.spyOn(taskRepository, 'find').mockResolvedValue(tasks);

      const result = await service.findAll();

      expect(result).toEqual(tasks);
      expect(taskRepository.find).toHaveBeenCalledWith({
        relations: ['priority', 'status'],
        order: { createdAt: 'DESC' },
      });
    });
  });

  describe('findOne', () => {
    it('should return a task by id', async () => {
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(mockTask);

      const result = await service.findOne(mockTask.id);

      expect(result).toEqual(mockTask);
      expect(taskRepository.findOne).toHaveBeenCalledWith({
        where: { id: mockTask.id },
        relations: ['priority', 'status'],
      });
    });

    it('should throw NotFoundException if task not found', async () => {
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(null);

      await expect(service.findOne('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update a task', async () => {
      const updateTaskDto = { name: 'Updated Task' };
      const updatedTask = { ...mockTask, ...updateTaskDto };

      jest
        .spyOn(taskRepository, 'findOne')
        .mockResolvedValueOnce(mockTask)
        .mockResolvedValueOnce(updatedTask);
      jest.spyOn(taskRepository, 'update').mockResolvedValue(undefined as any);

      const result = await service.update(mockTask.id, updateTaskDto);

      expect(result).toEqual(updatedTask);
      expect(taskRepository.update).toHaveBeenCalledWith(
        mockTask.id,
        updateTaskDto,
      );
      expect(taskRepository.findOne).toHaveBeenCalledTimes(2);
    });

    it('should throw NotFoundException if task to update not found', async () => {
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(null);

      await expect(
        service.update('non-existent-id', { name: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove a task', async () => {
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(mockTask);
      jest.spyOn(taskRepository, 'remove').mockResolvedValue(mockTask);

      await service.remove(mockTask.id);

      expect(taskRepository.remove).toHaveBeenCalledWith(mockTask);
    });

    it('should throw NotFoundException if task to remove not found', async () => {
      jest.spyOn(taskRepository, 'findOne').mockResolvedValue(null);

      await expect(service.remove('non-existent-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findPendingTasks', () => {
    it('should return tasks that are not completed', async () => {
      const completedStatus = {
        ...mockStatus,
        name: StatusType.TERMINADA,
        id: 'completed-status-id',
      };

      jest
        .spyOn(statusRepository, 'findOne')
        .mockResolvedValue(completedStatus);

      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockTask]),
      };

      jest
        .spyOn(taskRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder);

      const result = await service.findPendingTasks();

      expect(result).toEqual([mockTask]);
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'task.statusId != :completedStatusId',
        { completedStatusId: completedStatus.id },
      );
    });

    it('should return all tasks if completed status not found', async () => {
      jest.spyOn(statusRepository, 'findOne').mockResolvedValue(null);
      jest.spyOn(taskRepository, 'find').mockResolvedValue([mockTask]);

      const result = await service.findPendingTasks();

      expect(result).toEqual([mockTask]);
    });
  });

  describe('getNextTaskSJF', () => {
    it('should return the shortest task with highest priority', async () => {
      const completedStatus = {
        ...mockStatus,
        name: StatusType.TERMINADA,
        id: 'completed-status-id',
      };

      jest
        .spyOn(statusRepository, 'findOne')
        .mockResolvedValue(completedStatus);

      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockTask]),
      };

      jest
        .spyOn(taskRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder);

      const result = await service.getNextTaskSJF();

      expect(result).toEqual(mockTask);
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        'task.duration',
        'ASC',
      );
    });

    it('should return null if no completed status found', async () => {
      jest.spyOn(statusRepository, 'findOne').mockResolvedValue(null);

      const result = await service.getNextTaskSJF();

      expect(result).toBeNull();
    });

    it('should return null if no pending tasks', async () => {
      const completedStatus = {
        ...mockStatus,
        name: StatusType.TERMINADA,
        id: 'completed-status-id',
      };

      jest
        .spyOn(statusRepository, 'findOne')
        .mockResolvedValue(completedStatus);

      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };

      jest
        .spyOn(taskRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder);

      const result = await service.getNextTaskSJF();

      expect(result).toBeNull();
    });
  });

  describe('getTodayCompletedTasks', () => {
    it('should return tasks completed today', async () => {
      const completedStatus = {
        ...mockStatus,
        name: StatusType.TERMINADA,
        id: 'completed-status-id',
      };

      jest
        .spyOn(statusRepository, 'findOne')
        .mockResolvedValue(completedStatus);

      const mockQueryBuilder: any = {
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockTask]),
      };

      jest
        .spyOn(taskRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder);

      const result = await service.getTodayCompletedTasks();

      expect(result).toEqual([mockTask]);
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        'task.statusId = :completedStatusId',
        { completedStatusId: completedStatus.id },
      );
    });

    it('should return empty array if completed status not found', async () => {
      jest.spyOn(statusRepository, 'findOne').mockResolvedValue(null);

      const result = await service.getTodayCompletedTasks();

      expect(result).toEqual([]);
    });
  });

  describe('seedPrioritiesAndStatuses', () => {
    it('should seed priorities and statuses', async () => {
      jest.spyOn(priorityRepository, 'findOne').mockResolvedValue(null);
      jest.spyOn(priorityRepository, 'create').mockReturnValue(mockPriority);
      jest.spyOn(priorityRepository, 'save').mockResolvedValue(mockPriority);

      jest.spyOn(statusRepository, 'findOne').mockResolvedValue(null);
      jest.spyOn(statusRepository, 'create').mockReturnValue(mockStatus);
      jest.spyOn(statusRepository, 'save').mockResolvedValue(mockStatus);

      await service.seedPrioritiesAndStatuses();

      expect(priorityRepository.save).toHaveBeenCalledTimes(3);
      expect(statusRepository.save).toHaveBeenCalledTimes(3);
    });

    it('should not seed if priorities and statuses already exist', async () => {
      jest.spyOn(priorityRepository, 'findOne').mockResolvedValue(mockPriority);
      jest.spyOn(statusRepository, 'findOne').mockResolvedValue(mockStatus);
      jest.spyOn(priorityRepository, 'save');
      jest.spyOn(statusRepository, 'save');

      await service.seedPrioritiesAndStatuses();

      expect(priorityRepository.save).not.toHaveBeenCalled();
      expect(statusRepository.save).not.toHaveBeenCalled();
    });
  });
});
