import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Task } from './entities/task.entity';
import { Priority, PriorityLevel } from './entities/priority.entity';
import { Status, StatusType } from './entities/status.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    @InjectRepository(Priority)
    private readonly priorityRepository: Repository<Priority>,
    @InjectRepository(Status)
    private readonly statusRepository: Repository<Status>,
  ) {}

  async create(createTaskDto: CreateTaskDto): Promise<Task> {
    const task = this.taskRepository.create(createTaskDto);
    const savedTask = await this.taskRepository.save(task);
    return await this.findOne(savedTask.id);
  }

  async findAll(): Promise<Task[]> {
    return await this.taskRepository.find({
      relations: ['priority', 'status'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.taskRepository.findOne({
      where: { id },
      relations: ['priority', 'status'],
    });

    if (!task) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }

    return task;
  }

  async update(id: string, updateTaskDto: UpdateTaskDto): Promise<Task> {
    await this.findOne(id);
    await this.taskRepository.update(id, updateTaskDto);
    const updatedTask = await this.taskRepository.findOne({
      where: { id },
      relations: ['priority', 'status'],
    });

    if (!updatedTask) {
      throw new NotFoundException(`Task with ID ${id} not found after update`);
    }

    return updatedTask;
  }

  async remove(id: string): Promise<void> {
    const task = await this.findOne(id);
    await this.taskRepository.remove(task);
  }

  async findPendingTasks(): Promise<Task[]> {
    const completedStatus = await this.statusRepository.findOne({
      where: { name: StatusType.TERMINADA },
    });

    if (!completedStatus) {
      return await this.taskRepository.find({
        relations: ['priority', 'status'],
      });
    }

    return await this.taskRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.priority', 'priority')
      .leftJoinAndSelect('task.status', 'status')
      .where('task.statusId != :completedStatusId', {
        completedStatusId: completedStatus.id,
      })
      .orderBy('task.createdAt', 'DESC')
      .getMany();
  }

  async getNextTaskSJF(): Promise<Task | null> {
    const completedStatus = await this.statusRepository.findOne({
      where: { name: StatusType.TERMINADA },
    });

    if (!completedStatus) {
      return null;
    }

    const pendingTasks = await this.taskRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.priority', 'priority')
      .leftJoinAndSelect('task.status', 'status')
      .where('task.statusId != :completedStatusId', {
        completedStatusId: completedStatus.id,
      })
      .orderBy('task.duration', 'ASC')
      .addOrderBy(
        `CASE 
          WHEN priority.name = 'Urgente' THEN 1 
          WHEN priority.name = 'Normal' THEN 2 
          WHEN priority.name = 'Bajo' THEN 3 
          ELSE 4 
        END`,
        'ASC',
      )
      .getMany();

    return pendingTasks.length > 0 ? pendingTasks[0] : null;
  }

  async getTodayCompletedTasks(): Promise<Task[]> {
    const completedStatus = await this.statusRepository.findOne({
      where: { name: StatusType.TERMINADA },
    });

    if (!completedStatus) {
      return [];
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return await this.taskRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.priority', 'priority')
      .leftJoinAndSelect('task.status', 'status')
      .where('task.statusId = :completedStatusId', {
        completedStatusId: completedStatus.id,
      })
      .andWhere('task.endDate >= :today', { today })
      .andWhere('task.endDate < :tomorrow', { tomorrow })
      .orderBy('task.endDate', 'DESC')
      .getMany();
  }

  async seedPrioritiesAndStatuses(): Promise<void> {
    const priorities = [
      {
        name: PriorityLevel.URGENTE,
        description: 'Tareas urgentes que requieren atención inmediata',
      },
      {
        name: PriorityLevel.NORMAL,
        description: 'Tareas con prioridad normal',
      },
      { name: PriorityLevel.BAJO, description: 'Tareas de baja prioridad' },
    ];

    for (const priority of priorities) {
      const exists = await this.priorityRepository.findOne({
        where: { name: priority.name },
      });
      if (!exists) {
        await this.priorityRepository.save(
          this.priorityRepository.create(priority),
        );
      }
    }

    const statuses = [
      {
        name: StatusType.INICIADA,
        description: 'Tarea iniciada pero no en progreso activo',
      },
      {
        name: StatusType.EN_PROCESO,
        description: 'Tarea actualmente en proceso',
      },
      { name: StatusType.TERMINADA, description: 'Tarea completada' },
    ];

    for (const status of statuses) {
      const exists = await this.statusRepository.findOne({
        where: { name: status.name },
      });
      if (!exists) {
        await this.statusRepository.save(this.statusRepository.create(status));
      }
    }
  }
}
