# API de Gestión de Tareas - Despachador de Torrefactora

API REST para gestionar tareas diarias con algoritmo de planificación SJF (Short Job First).

## Descripción

Sistema de gestión de tareas que implementa las siguientes historias de usuario:

1. **Crear y gestionar tareas**: CRUD completo de tareas con nombre, descripción, duración y fechas
2. **Estados de tareas**: Iniciada, En Proceso, Terminada
3. **Prioridades**: Urgente, Normal, Bajo
4. **Algoritmo SJF**: Sugiere la próxima tarea a ejecutar basándose en duración y prioridad

---

## Inicio Rápido

**Nota:** Se descomentaron las .env del .gitignore para la prueba técnica

### Ejecutar con Docker

```bash
# Construir imagen
docker compose -f docker-compose.dev.yml build --no-cache app

# Levantar servicios
docker compose -f docker-compose.dev.yml up -d

# Ver logs
docker compose -f docker-compose.dev.yml logs -f app

# Frontend (sin docker)
pnpm run dev
```

**URLs:**

- API: http://localhost:3000
- Adminer: http://localhost:8080 (postgres/postgres/fedecafe)

### Detener servicios

```bash
docker compose -f docker-compose.dev.yml down -v
```

---

## Características Principales

### Backend (NestJS)

- **CRUD de Tareas**: Crear, leer, actualizar y eliminar tareas
- **Gestión de Estados**: Iniciada, En Proceso, Terminada
- **Sistema de Prioridades**: Urgente, Normal, Bajo
- **Algoritmo SJF (Shortest Job First)**: Optimiza el tiempo promedio de finalización
- **Trazabilidad**: Registro de tareas ejecutadas diariamente
- **Autenticación JWT**: Access tokens (5min) + Refresh tokens (3min inactividad)
- **TypeORM**: ORM con PostgreSQL
- **Dockerizado**: Contenedores con Postgres, Adminer y Node.js
- **Validación de Datos**: DTOs con class-validator

## Endpoints Disponibles

### Auth

- `POST /auth/signup` - Registrar nuevo usuario
- `POST /auth/login` - Iniciar sesión (obtiene access_token y refresh_token)
- `POST /auth/refresh` - Renovar token de acceso

### Tasks (🔒 Requieren autenticación JWT)

- `POST /tasks` - Crear nueva tarea
- `GET /tasks` - Obtener todas las tareas
- `GET /tasks/:id` - Obtener tarea específica
- `PATCH /tasks/:id` - Actualizar tarea
- `DELETE /tasks/:id` - Eliminar tarea
- `GET /tasks/pending` - Obtener tareas pendientes (no completadas)
- `GET /tasks/next-sjf` - Obtener próxima tarea sugerida (algoritmo SJF)
- `GET /tasks/today-completed` - Obtener tareas completadas hoy

**Nota:** Todos los endpoints de tasks requieren el header: `Authorization: Bearer <access_token>`

### Estructura de Tarea

```json
{
  "name": "string",
  "description": "string (opcional)",
  "beginDate": "date (opcional)",
  "endDate": "date (opcional)",
  "duration": "number (minutos)",
  "priorityId": "uuid",
  "statusId": "uuid"
}
```

### Prioridades Disponibles

- Urgente
- Normal
- Bajo

### Estados Disponibles

- Iniciada
- En Proceso
- Terminada

---

## Seguridad Implementada

### Autenticación & Autorización

- JWT con refresh tokens: Sesiones seguras con expiración
- Rate Limiting: Protección anti brute-force (3 intentos/min login)
- Password Hashing: bcrypt con salt rounds=10
- Guards JWT: Protección de endpoints privados

### Validación de Datos

- DTOs con class-validator: Validación exhaustiva de inputs
- Sanitización: Prevención de inyección SQL
- Límites anti-lavado: Monto máximo $1,000,000,000 COP

### Headers de Seguridad

- Helmet: Configuración de headers HTTP seguros
- CORS: Restringido a orígenes permitidos
- HTTPS Ready: Preparado para certificados SSL

### Base de Datos

- TypeORM: ORM que previene SQL injection

## Testing

### Tests Unitarios

```bash
# Ejecutar todos los tests unitarios
pnpm test
```

**Archivos de prueba:**

- `src/auth/auth.service.spec.ts` - Tests del servicio de autenticación
- `src/tasks/tasks.service.spec.ts` - Tests del servicio de tareas

### Tests E2E (End-to-End)

```bash
# Iniciar servicios de test
docker compose -f docker-compose.dev.yml up postgres-test -d

# Ejecutar tests E2E
pnpm test:e2e
```

**Cobertura de Tests E2E:**

- Health Check (1 test)
- Autenticación (5 tests: registro, duplicado, login, credenciales inválidas, refresh)
- Tasks - CRUD (7 tests: create, auth, validación, list, get, UUID inválido, update)
- Tasks - Special Endpoints (6 tests: pending, SJF, completed + 3 validaciones auth)
- Tasks - Delete (3 tests: delete exitoso, auth, task no existe)
- Rate limiting (1 test)

**Total: 23 tests E2E**

---

## Postman Collection

Importa la colección para probar todos los endpoints:

**`postman/Fedecafe-Tasks-API.postman_collection.json`**

**Incluye:**

- Tests automatizados para cada endpoint
- Variables de entorno auto-configuradas
- Tokens JWT guardados automáticamente
- Ejemplos de flujo completo de tareas
- Documentación detallada del algoritmo SJF

---

## Autor

**Heyner Humanez Almanza**
