# Feature: Fase 0 — Gestión de plantel (RF-1 .. RF-5)

**Status:** Fase 0 cerrada — F0-1..F0-6 commiteados (`580e992`, `89b7700`, `46570ff`, `e74ea25`, `c5b62c6`, `3ba61e0`) y F0-7 documentado (deuda #2/#12); 275 tests verdes.
**Branch:** `feat/gestion-plantel` (desde `main`). `docs/limpieza-documentacion` queda como rama aparte.
**Fuentes:** `MVP.md` (Fase 0) · `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-1..RF-5) · `backend/TECHNICAL_DEBT.md` (#2, #12).

## Specs

### S1 — RF-1: Alta de Jugador

> El sistema voleyTrack debe permitir al usuario administrador registrar un nuevo jugador ingresando: Nombre, Apellido y Fecha de nacimiento. El dorsal y la posición no son datos del jugador: se definen por equipo al vincularlo a un equipo (RF-5) o al crear el equipo con sus jugadores (RF-3).

### S2 — RF-2: Gestión de Jugador

> El sistema voleyTrack debe permitir al usuario administrador modificar los datos de un jugador existente, realizar una “baja lógica” y poder vincularlo a un equipo. El dorsal y la posición que usa en cada equipo se definen en la vinculación (RF-5).

### S3 — RF-3: Alta de Equipo

> El sistema voleyTrack debe permitir al usuario administrador registrar un nuevo equipo ingresando: Nombre del club y Entrenador. Puede incluir jugadores nuevos indicando el dorsal y la posición que usarán en el equipo.

### S4 — RF-4: Gestión de Equipo

> El sistema voleyTrack debe permitir al usuario administrador modificar los datos de un equipo existente y realizar una “baja lógica”.

### S5 — RF-5: Conformación de plantel

> El sistema voleyTrack debe permitir al usuario administrador asignar y desasignar jugadores existentes a un equipo especifico para conformar su lista de buena fe, indicando el dorsal y la posición que usará el jugador en ese equipo. Un jugador puede pertenecer a más de un equipo con un dorsal y una posición distintos en cada uno.

## Estado de partida (worktree actual, 2026-12-21)

- **Modelo de plantel:** el dorsal y la posición pertenecen a la membresía jugador↔equipo (tabla `miembro_plantel`, migración `V3__datos_por_equipo.sql`); `jugadores` ya no tiene `dorsal` ni `posicion`. Un jugador puede estar en varios equipos con dorsal y posición distintos.
- **Dominio:** `Jugador` sin dorsal ni posición (`actualizarDatos(nombre, apellido, fechaNacimiento)` valida antes de mutar); `MiembroPlantel(Jugador, int dorsal, Posicion posicion)` (record; dorsal > 0 y posición no nula); `Equipo` con `List<MiembroPlantel>`: `agregarJugador(jugador, dorsal, posicion)`, `rehidratarJugador(jugador, dorsal, posicion)`, `actualizarMiembro(jugador, dorsal, posicion)`, `dorsalDe`, `getMiembrosActivos()`; `Plantel.java` eliminado. `Jugador.equals/hashCode` por id (deuda #2 resuelta).
- **Persistencia:** `PlantelRepositoryPort`: `asignar(equipoId, jugadorId, dorsal, posicion)`, `desasignar`, `actualizarMiembro(equipoId, jugadorId, dorsal, posicion)`, `listarActivosPorEquipo`; `PlantelRepositoryPortImpl` sobre `miembro_plantel`; `EquipoRepositoryPortImpl` rehidrata el plantel desde `PlantelRepositoryPort`. `JugadorEntity`/`JugadorMapper` sin dorsal ni posición. `schema.sql` de test y `backend/schema.sql` actualizados.
- **Application/DTOs:** `JugadorDTO` sin dorsal ni posición; `MiembroPlantelDTO` con posición para el plantel de un equipo; `CrearJugadorDTO` y `EditarJugadorDTO` sin dorsal ni posición; `CrearJugadorEnEquipoDTO` (con posición y dorsal) anidado en `CrearEquipoDTO`; `EditarEquipoDTO`; `GestorEquipo.actualizarEquipo` y `GestorJugador.actualizarJugador` implementados; `GestorPartidoImpl` saca dorsal y posición del plantel del equipo (`equipo.dorsalDe`, `miembro.posicion()`).
- **Web:** `POST/GET/PUT /api/equipos...`, `GET /api/equipos/{equipoId}/jugadores` devuelve `MiembroPlantelDTO[]`; `POST/GET/PUT /api/jugadores...`; `ApiExceptionHandler` 404/409/400.
- **Tests:** 221 tests verdes (`./gradlew cleanTest test`).
- **Huecos:** sin pendientes de Fase 0 (RF-1..RF-5 implementados y validados); deuda técnica restante en `backend/TECHNICAL_DEBT.md` (#3, #4, #5, #6, #7, #8, #9, #10, #11).

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F0-1 | Baseline: verificar suite y commitear WIP | S1, S3, S5 | `feat(plantel): alta de equipo, jugador y plantel inicial` — **hecho en `580e992`** |
| F0-2 | Listados y detalle de equipos y jugadores | S1, S3 | `feat(plantel): listados y detalle de equipos y jugadores` — **hecho en `89b7700`** |
| F0-3 | Edición de equipos y jugadores | S2, S4 | `feat(plantel): dorsal y posición por equipo y edición` — **hecho en `46570ff`** |
| F0-4 | Baja lógica de equipos y jugadores | S2, S4 | `feat(plantel): baja lógica de equipos y jugadores` — **hecho en `e74ea25`** |
| F0-5 | Asignar y desasignar jugadores del plantel | S5 | `feat(plantel): asignar, actualizar y desasignar miembros` — **hecho en `c5b62c6`** |
| F0-6 | Validación de DTOs de entrada (@Valid + dominio) | S1..S5 | `feat(web): validar DTOs de entrada del plantel` — **hecho en `3ba61e0`** |
| F0-7 | Cierre: deuda #2/#12 documentada y suite verde | — | `docs(debt): documentar plantel y cerrar #2/#12` — **hecho** |

Regla general: un commit por tarea, tests junto con el código, y `cd backend && ./gradlew test` en verde antes de cada commit. Si una tarea crece, partir el commit (código+tests de una operación es una unidad).

### F0-1 — Baseline del WIP

- [x] Correr la suite completa (`cd backend && ./gradlew test`) y verificar que el WIP actual (incluyendo tests nuevos) esté verde.
- [x] Revisar los 28 cambios sin commitear y commitear sólo lo que corresponde a la Fase 0 (Equipo/Jugador/Plantel + tests). No mezclar `.openidea/` ni archivos ajenos.
- [x] Confirmar que entra `Jugador.equals/hashCode` + su test (deuda #2, ya escrita en el WIP).

Commit: `580e992` — 26 archivos, 908 inserciones / 128 eliminaciones, suite verde (`./gradlew test`).

**Listo cuando:** suite verde y working tree limpio con el baseline commiteado.

### F0-2 — Listados y detalle

- [x] `GestorEquipo.obtenerEquipo(UUID)` → `EquipoDTO` con `activo`; si no existe, `RecursoNoEncontradoException("Equipo no encontrado: " + id)`. Devuelve también inactivos con `activo:false`.
- [x] `GestorEquipo.obtenerEquipos()` → `List<EquipoDTO>` con todos los equipos y su estado.
- [x] `GestorEquipo.obtenerEquiposActivos()` → `List<EquipoActivoDTO>` sólo activos (sin endpoint por ahora).
- [x] `GestorJugadorPort.obtenerJugadores()` → `List<JugadorDTO>` con todos los jugadores y su estado.
- [x] `EquipoDTO` con `boolean activo`.
- [x] Endpoints: `GET /api/equipos`, `GET /api/equipos/{equipoId}` y `GET /api/jugadores`; listas vacías → 200 `[]`.
- [x] Tests de gestor y controllers: listados con activos e inactivos, 404 y lista vacía.

Commit: `89b7700` — 12 archivos, 301 inserciones / 6 eliminaciones, suite verde (193 tests).

**Listo cuando:** los listados y el detalle por id responden por API con tests en verde.

### F0-3 — Edición (RF-2, RF-4)

- [x] Dominio: `Jugador.actualizarDatos(nombre, apellido, fechaNacimiento)` sin dorsal ni posición, validando antes de mutar (mismos mensajes que el constructor); `Equipo.actualizarDatos(nombreClub, entrenador)` validando `nombreClub` no blank (también en el constructor de `Equipo`).
- [x] Caso de uso `GestorEquipo.actualizarEquipo(UUID, EditarEquipoDTO)` `@Transactional`: 404 si no existe, 409 si el nuevo nombre ya lo usa otro equipo (`existePorNombreClub` cuando el nombre cambia), guarda y devuelve `EquipoDTO`.
- [x] Caso de uso `GestorJugador.actualizarJugador(UUID, EditarJugadorDTO)` `@Transactional`: 404 si no existe; `Jugador.actualizarDatos(...)`. El dorsal y la posición no se editan acá: se gestionan por equipo en F0-5.
- [x] Endpoints: `PUT /api/equipos/{equipoId}` y `PUT /api/jugadores/{jugadorId}` (200 con DTO, 400/404/409 vía handler).
- [x] DTOs: `EditarEquipoDTO(nombreClub, entrenador)` y `EditarJugadorDTO(nombre, apellido, fechaNacimiento)`.
- [x] Tests: dominio (actualización válida, nombre inválido sin mutar), gestor (ok, 404, nombre vacío), controller (200/400/404/409), persistencia (round-trip de update; verificar que `guardar` hace UPDATE y no INSERT).

Commit: `46570ff` — 45 archivos, 995 inserciones / 380 eliminaciones (incluye migración V3 y dorsal/posición por equipo); suite verde (221 tests).

**Listo cuando:** se puede editar un equipo y un jugador por API con validaciones y tests.

### F0-4 — Baja lógica (RF-2, RF-4)

- [x] Casos de uso `GestorEquipo.darDeBajaEquipo(UUID)` y `GestorJugador.darDeBajaJugador(UUID)`: cargar, 404 si no existe, `desactivar()`, guardar. `@Transactional`.
- [x] Endpoints: `DELETE /api/equipos/{equipoId}` y `DELETE /api/jugadores/{jugadorId}` → 204 (sin body, `ResponseEntity.noContent().build()`).
- [x] Efecto en lecturas: los listados `GET /api/equipos` y `GET /api/jugadores` devuelven todos con `activo`; `obtenerEquiposActivos()` filtra activos; `GET /api/equipos/{id}/jugadores` devuelve sólo miembros activos (`getMiembrosActivos()`); no borrar filas ni tocar FKs (histórico de partidos intacto).
- [x] Idempotencia: si el recurso ya estaba inactivo, `DELETE` vuelve a responder 204 sin error.
- [x] Tests: dominio (`desactivar`), gestor (ok, 404, doble baja), controller (204, 404), integración (equipo con `activo=false` persiste; jugador desactivado no aparece en el plantel rehidratado).

Commit: `e74ea25` — 14 archivos, 212 inserciones; suite verde (236 tests).

**Listo cuando:** ambas bajas lógicas funcionan por API, los tests están verdes y `obtenerEquiposActivos()` excluye los inactivos.

### F0-5 — Asignar y desasignar jugadores al plantel (RF-5)

- [x] Reemplazar el `AsignacionJugadorDTO(nombreEquipo, idJugador)` sin uso por `AsignarJugadorDTO(UUID jugadorId, int dorsal, String posicion)` y agregar `EditarMiembroDTO(int dorsal, String posicion)` (el equipo va en el path).
- [x] Caso de uso `GestorEquipo.asignarJugador(UUID equipoId, AsignarJugadorDTO pedido)` `@Transactional`: equipo existe y activo (404 `"Equipo no encontrado: <id>"` / 409 `"El equipo está inactivo"`); jugador existe y activo (404 `"Jugador no encontrado: <id>"` / 409 `"El jugador está inactivo"`); `Posicion.desde(pedido.posicion())` (400 `"Posición inválida: <valor>"`); cargar el equipo con su plantel (`EquipoRepositoryPort.buscarPorId`), llamar `equipo.agregarJugador(jugador, dorsal, posicion)` y mapear resultado: `OK` → `plantelRepo.asignar(equipoId, jugadorId, dorsal, posicion)`, `DORSAL_DUPLICADO` → 409 `"El dorsal <n> está repetido en el plantel del equipo"`, `YA_EN_EL_PLANTEL` → 409 `"El jugador ya pertenece al equipo"`. Devuelve `MiembroPlantelDTO`.
- [x] Caso de uso `GestorEquipo.desasignarJugador(UUID equipoId, UUID jugadorId)` `@Transactional`: equipo existe (404); jugador existe (404); verificar membresía activa (si no, 404 `"El jugador no pertenece al equipo: <id>"`); `plantelRepo.desasignar(...)`.
- [x] Caso de uso `GestorEquipo.actualizarMiembro(UUID equipoId, UUID jugadorId, EditarMiembroDTO pedido)` `@Transactional`: cargar equipo y jugador; `equipo.actualizarMiembro(jugador, dorsal, posicion)` (dominio ya implementado) y `plantelRepo.actualizarMiembro(equipoId, jugadorId, dorsal, posicion)`; `DORSAL_DUPLICADO` → 409; `IllegalStateException` (no es miembro) → 404 `"El jugador no pertenece al equipo: <id>"`. Devuelve `MiembroPlantelDTO`.
- [x] Endpoints: `POST /api/equipos/{equipoId}/jugadores` con body `{"jugadorId": "...", "dorsal": 8, "posicion": "LIBERO"}` → 201 + `MiembroPlantelDTO` (Location `/api/equipos/{equipoId}/jugadores/{jugadorId}`); `PUT /api/equipos/{equipoId}/jugadores/{jugadorId}` con body `{"dorsal": 8, "posicion": "LIBERO"}` → 200 `MiembroPlantelDTO`; `DELETE /api/equipos/{equipoId}/jugadores/{jugadorId}` → 204.
- [x] No usar `EquipoRepositoryPortImpl.guardar` para escribir el plantel: la membresía se escribe siempre por `PlantelRepositoryPort` (ver F0-7).
- [x] Tests: gestor con mocks (asigna OK, dorsal duplicado 409 sin llamar `asignar`, ya en plantel 409, equipo/jugador inexistente 404, equipo/jugador inactivo 409, posición inválida 400, actualizar miembro OK/409/404, desasignar OK y 404 si no es miembro), controller (201/200/204/400/404/409), integración (asignar → `GET /api/equipos/{id}/jugadores` lo incluye con su dorsal y posición; desasignar → lo excluye; reasignar reactiva la fila con los nuevos datos; actualizar miembro cambia sólo ese equipo).

Tests escritos (sin commitear): RED hasta implementar los métodos/endpoints (`darDeBaja` ya commiteado).

Commit: `c5b62c6` — 10 archivos, 576 inserciones / 7 eliminaciones; suite verde (262 tests).

**Listo cuando:** RF-5 se puede operar de punta a punta por API con tests.

### F0-6 — Validación de entrada

- [x] Anotar los DTOs de request (`CrearEquipoDTO`, `CrearJugadorEnEquipoDTO`, `CrearJugadorDTO`, `EditarEquipoDTO`, `EditarJugadorDTO`, `AsignarJugadorDTO`, `EditarMiembroDTO`): `@NotBlank` en `nombreClub`/`nombre`/`apellido`/`posicion`, `@NotNull` en `fechaNacimiento`/`jugadores`/`jugadorId`, `@Positive` en `dorsal`, `@Valid` en la lista anidada de `CrearEquipoDTO`. `jugadores` vacío está permitido (nullable no).
- [x] `@Valid` en los `@RequestBody` de `EquipoController` (crear, actualizarEquipo, asignarJugador, actualizarMiembro) y `JugadorController` (crear, actualizarJugador).
- [x] Tests de controller: body inválido → 400 con `ApiError(status=400, error="Bad Request", mensaje no vacío)` y sin interacción con el port: nombreClub vacío, lista `jugadores` nula, jugador anidado con nombre vacío, dorsal 0 anidado; jugador con nombre/apellido vacío o fecha nula; alta/edición de miembro con `jugadorId` faltante, `dorsal` 0 o `posicion` vacía; edición de equipo con nombre vacío.

Estado en el worktree: implementado y suite verde (275 tests, `./gradlew cleanTest test`).

Commit: `3ba61e0` — 11 archivos, 251 inserciones / 20 eliminaciones.

**Listo cuando:** los 400 de validación son sistemáticos y no dependen de excepciones de dominio o de NPEs.

### F0-7 — Cierre de fase

- [x] Verificar que la suite completa esté verde y que `git status` no muestre archivos ajenos.
- [x] Documentar deuda #12: `EquipoRepositoryPortImpl.guardar` persiste sólo el equipo; las membresías van por `PlantelRepositoryPort`. Actualizar `backend/TECHNICAL_DEBT.md` (#2 y #12 resueltos) y `backend/ARCHITECTURE.md` si hace falta. (No se tocó `ARCHITECTURE.md` en esta rama: la versión limpia está en `docs/limpieza-documentacion`.)
- [x] Actualizar `DocsAnalisis/DocsAnalisis/VoleyTrack.md` — estado por RF de RF-1..5 y tildar Fase 0 en `MVP.md`.

**Listo cuando:** Fase 0 cerrada con commits por tarea y documentación al día.

## Contrato HTTP propuesto

| Método | Path | Body | Respuestas |
|---|---|---|---|
| GET | `/api/equipos` | — | 200 `EquipoDTO[]` (todos, con `activo`) |
| GET | `/api/equipos/{equipoId}` | — | 200 `EquipoDTO` / 404 |
| POST | `/api/equipos` | `CrearEquipoDTO` (jugadores con dorsal y posición) | 201 + Location / 400 / 409 |
| PUT | `/api/equipos/{equipoId}` | `EditarEquipoDTO` | 200 `EquipoDTO` / 400 / 404 / 409 |
| DELETE | `/api/equipos/{equipoId}` | — | 204 / 404 |
| GET | `/api/equipos/{equipoId}/jugadores` | — | 200 `MiembroPlantelDTO[]` (activos) / 404 |
| POST | `/api/equipos/{equipoId}/jugadores` | `AsignarJugadorDTO(jugadorId, dorsal, posicion)` | 201 `MiembroPlantelDTO` / 400 / 404 / 409 |
| PUT | `/api/equipos/{equipoId}/jugadores/{jugadorId}` | `{"dorsal": n, "posicion": "..."}` | 200 `MiembroPlantelDTO` / 400 / 404 / 409 |
| DELETE | `/api/equipos/{equipoId}/jugadores/{jugadorId}` | — | 204 / 404 |
| GET | `/api/jugadores` | — | 200 `JugadorDTO[]` (todos, con `activo`, sin dorsal ni posición) |
| GET | `/api/jugadores/{jugadorId}` | — | 200 `JugadorDTO` / 404 |
| POST | `/api/jugadores` | `CrearJugadorDTO` (sin dorsal ni posición) | 201 + Location / 400 |
| PUT | `/api/jugadores/{jugadorId}` | `EditarJugadorDTO` (sin dorsal ni posición) | 200 `JugadorDTO` / 400 / 404 |
| DELETE | `/api/jugadores/{jugadorId}` | — | 204 / 404 |

Errores con el contrato existente `ApiError(status, error, mensaje)`: 404 `RecursoNoEncontradoException`, 409 `ReglaDeNegocioException`, 400 `MethodArgumentNotValidException` / `IllegalArgumentException`.

## Decisiones a confirmar (propuestas)

1. **Listados (decidido):** `GET /api/equipos` y `GET /api/jugadores` devuelven todos con `activo`; `obtenerEquiposActivos()` filtra activos; el detalle por id incluye inactivos con `activo:false`.
2. **Baja lógica (propuesta):** idempotente (`DELETE` de algo ya inactivo → 204).
3. **`YA_EN_EL_PLANTEL`:** 409 con mensaje ("El jugador ya pertenece al equipo") en vez de idempotente.
4. **Un jugador en varios equipos (decidido):** permitido; dorsal y posición viven en la membresía (`miembro_plantel.dorsal`, `miembro_plantel.posicion`), así que cada equipo tiene su propio número y rol.
5. **Dorsal duplicado (decidido):** se valida contra los miembros activos del equipo (dominio `Equipo.agregarJugador`/`actualizarMiembro`); en Postgres hay índice único parcial `(equipo_id, dorsal) WHERE activo = true`; H2 no lo emula (documentado en `schema.sql`).
6. **Baja de equipo:** no desvincula jugadores ni toca partidos históricos; sólo marca `activo=false`.
7. **Posición por equipo (decidido, 2026-12-21):** igual que el dorsal, la posición (rol) pertenece a la membresía; `MiembroPlantel` valida posición no nula. El slot en cancha de la alineación (`AlineacionJugador.posicion`) sigue siendo un entero distinto.

## Log

- L1 — 2026-12-19 — «Ok, empecemos con la fase 0»
- L2 — 2026-12-19 — «El plan, pero yo escribo todo el backed. Tambien cambia de rama porfa»
- L3 — 2026-12-21 — «Hacelo vos. Antes mostrame como quedarian las tablas de la bdd»
- L4 — 2026-12-21 — «Ok, cambia el nombre de plantel a miembroPlantel, como lo habias propuesto para el record»
- L5 — 2026-12-21 — Decisión/evidencia: el dorsal pasa a la membresía jugador↔equipo (`miembro_plantel`, migración `V3__dorsal_por_plantel.sql`); `Jugador` queda sin dorsal; `MiembroPlantel(jugador, dorsal)` es el record de dominio; `JugadorDTO`/`CrearJugadorDTO`/`EditarJugadorDTO` sin dorsal; `MiembroPlantelDTO` y `CrearJugadorEnEquipoDTO` nuevos; F0-3 (edición) implementado en el worktree; 221 tests verdes.
- L6 — 2026-12-21 — «Tengo otra propuesta, si el dorsal vive en MiembroPlantel, no deberia tambien Posicion vivir en MiembroPlantel? Porque claro, un mismo jugador en un equipo puede ser libreo, en otro central o en otro punta» → Decisión: la posición (rol) también pasa a `miembro_plantel`; la migración V3 se renombra a `V3__datos_por_equipo.sql` y mueve dorsal + posición. `Jugador` queda sin dorsal ni posición (`actualizarDatos(nombre, apellido, fechaNacimiento)`); `MiembroPlantel(jugador, dorsal, posicion)`; `Equipo.agregarJugador/rehidratarJugador/actualizarMiembro` con dorsal y posición; `PlantelRepositoryPort.asignar/actualizarMiembro` con dorsal y posición; `JugadorDTO`/`CrearJugadorDTO`/`EditarJugadorDTO` sin posición; `MiembroPlantelDTO` toma la posición de la membresía; `GestorPartidoImpl` toma dorsal y posición del plantel del equipo; tests actualizados (221 verdes).
- L7 — 2026-12-23 — F0-5 (`c5b62c6`), F0-6 (`3ba61e0`) y F0-7 cerrados: endpoints de plantel (asignar/actualizar/desasignar con dorsal y posición), validación con `@Valid` en DTOs y controllers, deuda #2/#12 resueltas en `backend/TECHNICAL_DEBT.md`, estado por RF actualizado en `VoleyTrack.md` y Fase 0 tildada en `MVP.md`; 275 tests verdes.
