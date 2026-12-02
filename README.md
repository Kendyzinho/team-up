# Plataforma de Grupos Académicos — UTA

Plataforma web universitaria para la búsqueda y conformación de grupos de trabajo académicos entre estudiantes de la Universidad de Tarapacá (UTA).

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | Angular 21 + Angular Material (standalone components, signals) |
| Backend | Laravel 12 — API REST con Laravel Sanctum |
| Base de datos | MariaDB 10.4+ (probado con MariaDB 13) |

## Estructura del repositorio

```
.
├── backend/     # API REST Laravel 12
│   ├── app/Http/Controllers/Api/   # Controladores (auth, catálogo, grupos, admin, docente)
│   ├── app/Models/                 # User, Subject, Section, Group, GroupMember, Application
│   ├── app/Notifications/          # Notificaciones de postulaciones (canal database)
│   ├── database/migrations/        # Esquema de la base de datos
│   ├── database/seeders/           # Datos de demostración
│   └── routes/api.php              # Definición de endpoints
└── frontend/    # Aplicación Angular 21 + Material
    └── src/app/
        ├── core/                   # Modelos, servicios, guards e interceptor
        ├── layout/                 # Shell autenticado (sidenav + toolbar)
        ├── pages/                  # Vistas por rol (auth, estudiante, docente, admin)
        └── shared/                 # Diálogos y pipes reutilizables
```

## Requisitos

- PHP 8.2+ y Composer
- Node.js 20.19+ / 22.12+ / 24+ y npm
- MariaDB 10.4+ (o superior)

## Puesta en marcha

### 1. Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Crea la base de datos y ajusta las credenciales en `.env` si es necesario:

```sql
CREATE DATABASE plataforma_grupos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```bash
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

La API queda disponible en `http://127.0.0.1:8000/api`.

### 2. Frontend

```bash
cd frontend
npm install
npm start
```

La aplicación queda disponible en `http://localhost:4200`.

> La URL de la API se configura en `frontend/src/environments/environment.ts`
> (`apiUrl`). Por defecto apunta a `http://127.0.0.1:8000/api`.

## Cuentas de prueba

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | `admin@uta.cl` | `password` |
| Docente | `juan.perez@uta.cl` | `password` |
| Docente | `maria.gonzalez@uta.cl` | `password` |
| Estudiante | `ana.silva@alumnos.uta.cl` | `password` |
| Estudiante | `bruno.diaz@alumnos.uta.cl` | `password` |
| Estudiante | `carla.rojas@alumnos.uta.cl` | `password` |
| Estudiante | `diego.munoz@alumnos.uta.cl` | `password` |
| Estudiante | `elena.torres@alumnos.uta.cl` | `password` |
| Estudiante | `felipe.araya@alumnos.uta.cl` | `password` |

Solo los estudiantes pueden registrarse por su cuenta y deben usar un correo `@alumnos.uta.cl`.
Los docentes y administradores son creados por un administrador con correo `@uta.cl`.

## Roles y funcionalidades

### Estudiante
- Explora asignaturas y secciones (ej. Grupo A, B, C) con su docente.
- Visualiza los grupos existentes, líder y cupos (`4 de 5 integrantes`).
- Crea un grupo y queda automáticamente como líder.
- Postula a grupos con vacantes y recibe notificaciones del estado.
- Consulta sus grupos, postulaciones y notificaciones.

### Docente
- Visualiza las secciones que tiene asignadas y el avance de sus grupos.
- Revisa integrantes y postulaciones de cada grupo.
- Exporta la nómina de grupos de una sección en CSV.

### Administrador
- CRUD de asignaturas (ramos).
- CRUD de secciones, incluyendo docente asignado, horario y sala.
- CRUD de usuarios (estudiantes, docentes y administradores).

## Endpoints principales

### Públicos
| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/register` | Registro de estudiante (`@alumnos.uta.cl`) |
| POST | `/api/login` | Inicio de sesión (devuelve token Sanctum) |
| GET | `/api/subjects` | Catálogo de asignaturas con secciones |
| GET | `/api/subjects/{id}` | Detalle de asignatura |
| GET | `/api/sections/{id}` | Detalle de sección con grupos |
| GET | `/api/sections/{id}/groups` | Grupos de una sección |
| GET | `/api/groups/{id}` | Detalle público de un grupo |

### Autenticados
| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/api/me` | Usuario actual |
| POST | `/api/logout` | Cierra la sesión actual |
| GET | `/api/my/groups` | Grupos del estudiante |
| GET | `/api/my/applications` | Postulaciones del estudiante |
| POST | `/api/groups` | Crear grupo (estudiante) |
| PATCH | `/api/groups/{id}` | Editar grupo (líder/admin) |
| DELETE | `/api/groups/{id}` | Eliminar grupo (líder/admin) |
| POST | `/api/groups/{id}/leave` | Salir de un grupo |
| DELETE | `/api/groups/{id}/members/{userId}` | Eliminar integrante (líder) |
| POST | `/api/groups/{id}/applications` | Postular a un grupo (estudiante) |
| GET | `/api/groups/{id}/applications` | Postulaciones del grupo (líder/docente/admin) |
| PATCH | `/api/applications/{id}` | Aceptar/rechazar postulación (líder) |
| DELETE | `/api/applications/{id}` | Cancelar postulación propia |
| GET | `/api/notifications` | Notificaciones del usuario |
| PATCH | `/api/notifications/{id}/read` | Marcar notificación como leída |
| PATCH | `/api/notifications/read-all` | Marcar todas como leídas |

### Administración (`role:admin`)
`/api/admin/subjects`, `/api/admin/sections`, `/api/admin/users` (CRUD REST).

### Docente (`role:teacher,admin`)
`/api/teacher/sections`, `/api/teacher/sections/{id}` y
`/api/teacher/sections/{id}/export` (CSV).

## Verificación

```bash
# Backend: rutas y sintaxis
cd backend
php artisan route:list --path=api
php -l app/Http/Controllers/Api/AuthController.php

# Frontend: build de producción
cd frontend
npm run build
```
