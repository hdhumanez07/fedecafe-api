/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { HttpExceptionFilter } from './../src/common/filters/http-exception.filter';
import { DataSource } from 'typeorm';

describe('Fedecafe API (e2e)', () => {
  let app: INestApplication<App>;
  let authToken: string;
  let refreshToken: string;
  let taskId: string;
  let priorityId: string;
  let statusId: string;
  let statusEnProcesoId: string;
  let statusTerminadaId: string;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: false,
        },
      }),
    );

    app.useGlobalFilters(new HttpExceptionFilter());

    app.enableCors({
      origin: '*',
      credentials: true,
    });

    await app.init();

    dataSource = app.get(DataSource);

    await dataSource.query('DELETE FROM tasks');
    await dataSource.query('DELETE FROM users');

    await new Promise((resolve) => setTimeout(resolve, 1500));

    const priorities = await dataSource.query(
      'SELECT * FROM priorities ORDER BY name',
    );

    if (!priorities || priorities.length !== 3) {
      throw new Error('Priorities not seeded correctly');
    }

    priorityId = priorities[2].id;

    const statuses = await dataSource.query(
      'SELECT * FROM statuses ORDER BY name',
    );

    if (!statuses || statuses.length !== 3) {
      throw new Error('Statuses not seeded correctly');
    }

    const iniciada = statuses.find((s: any) => s.name === 'Iniciada');
    const enProceso = statuses.find((s: any) => s.name === 'En Proceso');
    const terminada = statuses.find((s: any) => s.name === 'Terminada');

    if (!iniciada || !enProceso || !terminada) {
      throw new Error('Status names not found');
    }

    statusId = iniciada.id;
    statusEnProcesoId = enProceso.id;
    statusTerminadaId = terminada.id;
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM tasks');
    await dataSource.query('DELETE FROM users');
    await app.close();
  });

  describe('Health Check', () => {
    it('/health (GET) should return health status', () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('status');
          expect(res.body).toHaveProperty('info');
        });
    });
  });

  describe('Authentication', () => {
    const testUser = {
      username: `testuser_${Date.now()}`,
      email: `test_${Date.now()}@example.com`,
      password: 'Password123',
    };

    it('/auth/register (POST) should register a new user', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('message');
          expect(res.body).toHaveProperty('user');
          expect(res.body.user).toHaveProperty('id');
          expect(res.body.user.username).toBe(testUser.username);
        });
    });

    it('/auth/register (POST) should fail with duplicate username', () => {
      return request(app.getHttpServer())
        .post('/auth/register')
        .send(testUser)
        .expect(409);
    });

    it('/auth/login (POST) should login and return tokens', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: testUser.username,
          password: testUser.password,
        })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('access_token');
          expect(res.body).toHaveProperty('refresh_token');
          expect(res.body.token_type).toBe('Bearer');
          expect(res.body.expires_in).toBe(300);
          authToken = res.body.access_token;
          refreshToken = res.body.refresh_token;
        });
    });

    it('/auth/login (POST) should fail with invalid credentials', () => {
      return request(app.getHttpServer())
        .post('/auth/login')
        .send({
          username: testUser.username,
          password: 'WrongPassword',
        })
        .expect(401);
    });

    it('/auth/refresh (POST) should refresh access token', async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));

      return request(app.getHttpServer())
        .post('/auth/refresh')
        .send({ refresh_token: refreshToken })
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('access_token');
          expect(res.body).toHaveProperty('refresh_token');
          authToken = res.body.access_token;
          refreshToken = res.body.refresh_token;
        });
    });
  });

  describe('Tasks - CRUD', () => {
    const testTask = {
      name: 'Revisar calidad de tostado',
      description: 'Inspección del lote 234',
      duration: 15,
    };

    it('/tasks (POST) should create a task', () => {
      return request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          ...testTask,
          priorityId,
          statusId,
        })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.name).toBe(testTask.name);
          expect(res.body.duration).toBe(testTask.duration);
          expect(res.body).toHaveProperty('priority');
          expect(res.body).toHaveProperty('status');
          taskId = res.body.id;
        });
    });

    it('/tasks (POST) should fail without authentication', () => {
      return request(app.getHttpServer())
        .post('/tasks')
        .send({
          ...testTask,
          priorityId,
          statusId,
        })
        .expect(401);
    });

    it('/tasks (POST) should fail with invalid data', () => {
      return request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: '',
          duration: -10,
          priorityId,
          statusId,
        })
        .expect(400);
    });

    it('/tasks (GET) should return all tasks', () => {
      return request(app.getHttpServer())
        .get('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBeGreaterThan(0);
        });
    });

    it('/tasks/:id (GET) should return a task by id', () => {
      return request(app.getHttpServer())
        .get(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.id).toBe(taskId);
          expect(res.body.name).toBe(testTask.name);
        });
    });

    it('/tasks/:id (GET) should fail with invalid UUID', () => {
      return request(app.getHttpServer())
        .get('/tasks/invalid-uuid')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(400);
    });

    it('/tasks/:id (PATCH) should update a task', () => {
      const updateData = {
        statusId: statusEnProcesoId,
        beginDate: new Date().toISOString(),
      };

      return request(app.getHttpServer())
        .patch(`/tasks/${taskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData)
        .expect(200)
        .expect((res) => {
          expect(res.body.statusId).toBe(statusEnProcesoId);
          expect(res.body).toHaveProperty('beginDate');
        });
    });
  });

  describe('Tasks - Special Endpoints', () => {
    let task1Id: string;
    let task2Id: string;
    let task3Id: string;

    beforeAll(async () => {
      const task1 = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Tarea Corta Urgente',
          description: 'Tarea de prueba 1',
          duration: 5,
          priorityId,
          statusId,
        });
      task1Id = task1.body.id;

      const task2 = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Tarea Larga Normal',
          description: 'Tarea de prueba 2',
          duration: 30,
          priorityId: await getPriorityId('Normal'),
          statusId,
        });
      task2Id = task2.body.id;

      const task3 = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Tarea Media Urgente',
          description: 'Tarea de prueba 3',
          duration: 15,
          priorityId,
          statusId: statusTerminadaId,
          endDate: new Date().toISOString(),
        });
      task3Id = task3.body.id;
    });

    async function getPriorityId(name: string): Promise<string> {
      const result = await dataSource.query(
        'SELECT id FROM priorities WHERE name = $1',
        [name],
      );
      return result[0].id;
    }

    it('/tasks/pending (GET) should return only non-completed tasks', () => {
      return request(app.getHttpServer())
        .get('/tasks/pending')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          const completedTask = res.body.find((t: any) => t.id === task3Id);
          expect(completedTask).toBeUndefined();
          const pendingTasks = res.body.filter(
            (t: any) => t.id === task1Id || t.id === task2Id,
          );
          expect(pendingTasks.length).toBeGreaterThan(0);
        });
    });

    it('/tasks/next-sjf (GET) should return shortest job with highest priority', () => {
      return request(app.getHttpServer())
        .get('/tasks/next-sjf')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body).toHaveProperty('duration');
          expect(res.body).toHaveProperty('priority');
          expect(res.body.priority).toHaveProperty('name');
          const isTask1 = res.body.id === task1Id;
          const isTask2 = res.body.id === task2Id;
          expect(isTask1 || isTask2).toBe(true);
        });
    });

    it('/tasks/today-completed (GET) should return tasks completed today', () => {
      return request(app.getHttpServer())
        .get('/tasks/today-completed')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          const completedToday = res.body.find((t: any) => t.id === task3Id);
          expect(completedToday).toBeDefined();
          expect(completedToday.status.name).toBe('Terminada');
        });
    });

    it('/tasks/pending (GET) should fail without authentication', () => {
      return request(app.getHttpServer()).get('/tasks/pending').expect(401);
    });

    it('/tasks/next-sjf (GET) should fail without authentication', () => {
      return request(app.getHttpServer()).get('/tasks/next-sjf').expect(401);
    });

    it('/tasks/today-completed (GET) should fail without authentication', () => {
      return request(app.getHttpServer())
        .get('/tasks/today-completed')
        .expect(401);
    });
  });

  describe('Tasks - Delete', () => {
    it('/tasks/:id (DELETE) should delete a task', async () => {
      const taskToDelete = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Tarea a Eliminar',
          description: 'Esta tarea será eliminada',
          duration: 10,
          priorityId,
          statusId,
        });

      const deleteTaskId = taskToDelete.body.id;

      return request(app.getHttpServer())
        .delete(`/tasks/${deleteTaskId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(204);
    });

    it('/tasks/:id (DELETE) should fail without authentication', () => {
      return request(app.getHttpServer())
        .delete(`/tasks/${taskId}`)
        .expect(401);
    });

    it('/tasks/:id (DELETE) should fail with non-existent task', () => {
      return request(app.getHttpServer())
        .delete('/tasks/123e4567-e89b-12d3-a456-426614174999')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limiting on login endpoint', async () => {
      const loginData = {
        username: 'testuser',
        password: 'password',
      };

      const requests = Array(4)
        .fill(null)
        .map(() =>
          request(app.getHttpServer()).post('/auth/login').send(loginData),
        );

      const responses = await Promise.all(requests);

      const rateLimited = responses.some((res) => res.status === 429);
      expect(rateLimited).toBe(true);
    });
  });
});
