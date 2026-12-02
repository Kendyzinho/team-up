# Historias de Usuario — Plataforma de Grupos Académicos UTA

Documento de referencia para la división del trabajo en ramas y commits.
Cada historia indica la rama responsable y sus criterios de aceptación.

| ID | Rama responsable | Encargado |
| --- | --- | --- |
| HU-01 | `feature/auth-y-roles` | Integrante 1 |
| HU-02 | `feature/auth-y-roles` | Integrante 1 |
| HU-03 | `feature/catalogo-academico` | Integrante 2 |
| HU-04 | `feature/grupos` | Integrante 3 |
| HU-05 | `feature/grupos` | Integrante 3 |
| HU-06 | `feature/postulaciones` | Integrante 4 |
| HU-07 | `feature/postulaciones` | Integrante 4 |
| HU-08 | `feature/postulaciones` | Integrante 4 |
| HU-09 | `feature/docente-admin` | Integrante 5 |
| HU-10 | `feature/docente-admin` | Integrante 5 |

---

## HU-01 — Registro de estudiante

**Como** estudiante de la UTA **quiero** registrarme con mi correo institucional
**para** acceder a la plataforma y buscar grupos.

**Criterios de aceptación**
- [ ] Solo se aceptan correos terminados en `@alumnos.uta.cl`.
- [ ] El correo debe ser único; si ya existe, se informa el error.
- [ ] La contraseña se almacena cifrada y se valida su confirmación.
- [ ] Al registrarse, el usuario queda con rol `student`.
- [ ] El registro exitoso devuelve un token de acceso (Sanctum).
- [ ] El formulario muestra mensajes de error de validación.

---

## HU-02 — Inicio de sesión y control de acceso por rol

**Como** usuario registrado **quiero** iniciar y cerrar sesión **para** acceder
solo a las funciones de mi rol.

**Criterios de aceptación**
- [ ] El login valida correo y contraseña y devuelve un token Sanctum.
- [ ] El token se envía en las peticiones autenticadas (interceptor).
- [ ] Rutas privadas redirigen al login si no hay sesión activa.
- [ ] Un estudiante no puede acceder a rutas de docente ni de administrador.
- [ ] Un docente no puede acceder a rutas de administrador.
- [ ] El cierre de sesión invalida el token actual.
- [ ] Las vistas muestran el rol del usuario autenticado.

---

## HU-03 — Explorar catálogo académico

**Como** estudiante **quiero** explorar asignaturas y secciones con su docente
**para** elegir dónde buscar o crear un grupo.

**Criterios de aceptación**
- [ ] Se listan las asignaturas disponibles.
- [ ] Cada asignatura muestra sus secciones (grupo A, B, C, etc.).
- [ ] Cada sección muestra docente, horario, sala y cantidad de grupos.
- [ ] El detalle de sección lista sus grupos con líder y cupos (`4 de 5`).
- [ ] El catálogo público es accesible sin autenticación.
- [ ] Se manejan estados de carga y error en la interfaz.

---

## HU-04 — Crear y administrar grupo

**Como** estudiante **quiero** crear un grupo con cupos definidos **para**
formar un equipo de trabajo y quedar como líder.

**Criterios de aceptación**
- [ ] Solo un estudiante autenticado puede crear un grupo.
- [ ] Se solicita nombre, descripción, cupo máximo y sección.
- [ ] El cupo máximo es mayor o igual a 2 y no excede el límite permitido.
- [ ] El creador queda automáticamente como líder e integrante.
- [ ] El líder puede editar nombre, descripción y cupo del grupo.
- [ ] El líder puede eliminar su grupo.
- [ ] El detalle del grupo muestra integrantes, líder y cupos disponibles.
- [ ] Un usuario no puede crear dos grupos en la misma sección.

---

## HU-05 — Gestión de integrantes y salida del grupo

**Como** líder **quiero** administrar los integrantes **para** mantener el
equipo actualizado; **como** integrante **quiero** poder salir del grupo.

**Criterios de aceptación**
- [ ] El líder puede eliminar a un integrante distinto de sí mismo.
- [ ] Un integrante puede salir de un grupo (excepto el líder).
- [ ] El líder no puede abandonar el grupo sin eliminarlo o transferir el rol.
- [ ] No se puede superar el cupo máximo de integrantes.
- [ ] Al liberar un cupo, el grupo vuelve a aceptar postulaciones.
- [ ] Las acciones no autorizadas devuelven error `403`.

---

## HU-06 — Postular a un grupo

**Como** estudiante **quiero** postular a un grupo con vacantes **para** unirme
a un equipo de trabajo.

**Criterios de aceptación**
- [ ] Solo se puede postular a grupos con cupo disponible.
- [ ] No se puede postular si ya perteneces al grupo.
- [ ] No se puede postular dos veces al mismo grupo.
- [ ] La postulación se crea en estado `pending`.
- [ ] El estudiante puede cancelar su postulación mientras esté pendiente.
- [ ] Se muestra el listado de postulaciones propias y su estado.

---

## HU-07 — Revisar postulaciones

**Como** líder **quiero** aceptar o rechazar postulaciones **para** elegir a
los integrantes de mi grupo.

**Criterios de aceptación**
- [ ] Solo el líder (o admin) puede ver las postulaciones del grupo.
- [ ] El líder puede aceptar una postulación pendiente.
- [ ] Al aceptar, el postulante se agrega como integrante y el estado cambia a `accepted`.
- [ ] Al aceptar se respeta el cupo máximo; si está lleno, se rechaza la operación.
- [ ] El líder puede rechazar una postulación; el estado cambia a `rejected`.
- [ ] Una postulación ya resuelta no puede volver a procesarse.

---

## HU-08 — Notificaciones de postulaciones

**Como** estudiante **quiero** recibir notificaciones **para** enterarme del
resultado de mis postulaciones.

**Criterios de aceptación**
- [ ] Al postular, el líder del grupo recibe una notificación.
- [ ] Al aceptar o rechazar, el postulante recibe una notificación.
- [ ] Las notificaciones se guardan en la base de datos (canal `database`).
- [ ] El usuario ve su listado de notificaciones con fecha y estado leído.
- [ ] Se puede marcar una notificación como leída.
- [ ] Se pueden marcar todas las notificaciones como leídas.
- [ ] Se muestra un indicador de notificaciones no leídas.

---

## HU-09 — Panel docente y exportación

**Como** docente **quiero** ver mis secciones y grupos **para** hacer seguimiento
y exportar la nómina de integrantes.

**Criterios de aceptación**
- [ ] El docente solo ve las secciones que tiene asignadas.
- [ ] Cada sección muestra sus grupos y el avance de cupos.
- [ ] El detalle de sección lista integrantes y postulaciones por grupo.
- [ ] Se puede exportar la nómina de la sección en formato CSV.
- [ ] El CSV incluye grupo, líder e integrantes.
- [ ] Un estudiante no puede acceder al panel docente.

---

## HU-10 — Panel de administración

**Como** administrador **quiero** gestionar usuarios, asignaturas y secciones
**para** mantener actualizada la información académica.

**Criterios de aceptación**
- [ ] CRUD de asignaturas (crear, listar, editar, eliminar).
- [ ] CRUD de secciones con asignatura, docente, horario y sala.
- [ ] CRUD de usuarios con rol `student`, `teacher` o `admin`.
- [ ] Docentes y administradores usan correo `@uta.cl`.
- [ ] Se valida que no existan correos duplicados.
- [ ] Solo un administrador puede acceder a estas rutas.
- [ ] Se impide eliminar registros con dependencias activas (grupos, secciones).
