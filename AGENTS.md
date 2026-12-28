# Stack y Arquitectura — VoleyTrack

> Snapshot verificado del worktree al 2026-12-28. Requisitos canónicos y estado por RF: `DocsAnalisis/DocsAnalisis/VoleyTrack.md`. Arquitectura en detalle: `backend/ARCHITECTURE.md`. Deuda conocida: `backend/TECHNICAL_DEBT.md`. **Fase 0 cerrada en backend (RF-1..RF-5), Fase 1 cerrada (RF-6, RF-7, RF-11), Fase 2 cerrada (RF-14), Fase 3 cerrada (RF-15, RF-17, RF-18; RNF-03/RNF-04) y Fase 4 cerrada (integración frontend ↔ backend).**

## Alcance del MVP

- **Torneos fuera del MVP** (también excluidos en la spec de requisitos). El frontend tiene páginas de torneos como exploración de diseño post-MVP, sin backend.
- Faltantes funcionales del backend (detalle en el estado por RF de `VoleyTrack.md`): RF-16 y RF-19 (mails, fuera del MVP).

## Backend

| Decisión | Stack | Estado |
|----------|-------|--------|
| **Lenguaje** | Java 21 | ✅ |
| **Framework** | Spring Boot 4.1.0 (WebMVC, Data JDBC, Validation, Flyway, WebSocket, Security) | ✅ |
| **Build** | Gradle 9.5.1 | ✅ |
| **Persistencia** | Spring Data JDBC + Flyway (migraciones `V1`..`V6`) | ✅ |
| **Base de datos** | PostgreSQL 16 (prod) / H2 (test) | ✅ |
| **Arquitectura** | Hexagonal (Ports & Adapters) + GRASP | ✅ |
| **Testing** | JUnit 5 + AssertJ + Mockito | ✅ |

Evidencia del worktree (2026-12-28):

- `backend/src`: 164 `.java` en `src/main` y 43 en `src/test` (401 tests).
- `adapter/in/web/`: 6 controllers REST (`EquipoController`, `JugadorController`, `PartidoController`, `PreparacionPartidoController`, `SetController`, `UsuarioController`) + `ApiExceptionHandler`; 32 endpoints.
- Autenticación RF-15/17/18 (Fase 3): Spring Security + Auth0 `java-jwt` 4.5.0; JWT HS256 Bearer (default 8 h, `app.jwt.*`) con claim `ver` contra `usuarios.token_version` (`V5__auth_usuarios.sql`); BCrypt vía dominio `Password`/`PasswordHasher` + adaptador `BCryptPasswordHasher`; endpoints `POST /api/usuarios/login`, `POST /api/usuarios/logout`, `PUT /api/usuarios/password`, `POST /api/usuarios/planilleros` (alta con clave temporal de una sola vez y cambio obligatorio); GETs de `/api/**` y WS `/ws/partidos/*` públicos; bootstrap del primer admin (`AdminBootstrap`, env `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD`); `GestorEmail` sigue vacío (RF-16/RF-19 fuera del MVP).
- `adapter/in/websocket/`: `PartidoWebSocketHandler` + `WebSocketConfig` (`/ws/partidos/*`), con push vía `NotificadorPizarraPortImpl`; `PizarraEnVivoDTO` incluye `estadisticas`.
- Estadísticas RF-14: `GET /api/partidos/{partidoId}/estadisticas` y `PizarraEnVivoDTO.estadisticas` derivadas de los eventos; defensa diferida #16 y `puntosJugados` en 0.
- Migraciones Flyway: `V1__esquema_inicial.sql`, `V2__alineacion.sql`, `V3__datos_por_equipo.sql`, `V4__evento_equipo.sql`, `V5__auth_usuarios.sql`, `V6__reconciliar_plantel.sql` — V6 reconcilia el drift de `V3` contra PostgreSQL real (`miembro_plantel.posicion` con backfill y `NOT NULL`; baja de `jugadores.posicion`); `V3` fue corregido retroactivamente con V6 en lugar de reescribir migraciones ya aplicadas.
- La URL de PostgreSQL requiere `?stringtype=unspecified` (ver `TECHNICAL_DEBT.md` #5).

## Frontend

| Decisión | Stack | Estado |
|----------|-------|--------|
| **Framework** | React 19 + Vite 8 + TypeScript 6 (RNF-07) | ✅ |
| **UI** | Tailwind CSS 4 + componentes propios (`frontend/src/components`) | ✅ |
| **Router** | TanStack Router (`frontend/src/App.tsx`, `frontend/src/router.tsx`) | ✅ |
| **Testing** | Vitest (`cd frontend && pnpm test`) | ✅ |

Implementado en `frontend/` con features `public`, `scoring`, `auth` y `admin`; integrado con la API (Fase 4 cerrada). Diseño canónico: `frontend/design/` (pack HTML/CSS en `frontend/design/html/`).

**Estado (Fase 4 cerrada):** la UI consume la API real sin fixtures de runtime — capa `frontend/src/api/` con axios + `@tanstack/react-query` (`QueryClientProvider` en `main.tsx`), JWT en `sessionStorage` sólo vía el módulo de sesión de `src/api/`, login/logout/cambio de contraseña reales, guards de rutas admin/scoring, manejo 401→login y 403 must-change→change-password; páginas públicas (dashboard, partidos, pizarra WS con reconexión + fallback REST, estadísticas), admin (equipos/jugadores/plantel/partidos/alta de planillero) y scoring (preparación, puntos, sustituciones) contra la API; torneos ocultos de nav/rutas del MVP (páginas como exploración post-MVP). `paginasSinFixtures.test.ts` escanea las páginas de producción; `boundary` permite transporte/sesión sólo en `src/api/**` con restricciones vigentes. 65 archivos de test / 501 tests (`cd frontend && pnpm test`). Proxy de desarrollo de Vite: `/api` → `http://localhost:8080` y `/ws` → `ws://localhost:8080` (`ws:true`); defaults `VITE_API_URL ?? "/api"` y `VITE_WS_URL ?? "/ws"` (no existe `.env.example`: la policy bloquea archivos `.env*`; variables documentadas en `README.md`).

## Dominio

27 clases de dominio implementadas con TDD (25 de Fase 0–2 + `Password` y `PasswordHasher` de Fase 3). Cubre:

- **Enums**: Posicion, EstadoPartido, EstadoSet, TipoFundamento, TipoSustitucion, TipoLado, RolUsuario, ResultadoAsignacion
- **Partido**: Partido, SetPartido, Marcador, Cambios, CantSets, Lado
- **Equipo**: Equipo, Jugador, MiembroPlantel, Alineacion, AlineacionJugador
- **Eventos**: Evento, Sustitucion
- **Usuarios**: Usuario, Admin, Planillero, Password, PasswordHasher
- **Proyección**: Estadistica

El dorsal y la posición (rol) pertenecen a `MiembroPlantel` (membresía jugador↔equipo, tabla `miembro_plantel`), no a `Jugador`: un mismo jugador puede tener dorsal y posición distintos en equipos distintos. `Equipo` guarda `List<MiembroPlantel>` y `PlantelRepositoryPort` es el único camino de escritura de membresías (`asignar`, `desasignar`, `actualizarMiembro`).

## Reglas de negocio

RN-01 a RN-06 implementadas y testeadas (ver `DocsAnalisis/DocsAnalisis/VoleyTrack.md`).

## Próximos pasos (camino a MVP)

1. Abrir y mergear el PR de Fase 4 (`feat/fase-4-integracion-frontend` → `main`, issue #139).
2. Fase 5 — operación mínima: `Dockerfile`, CI, Actuator/health, CORS y perfiles.
3. Follow-ups de Fase 3/4 abiertos en issues #118–#122 (sin `PUT/DELETE /api/partidos/{id}`, sin listado/edición de staff, sin set actual/historial en pizarra, WS sin broadcast en sustituciones/inicio/alineación #122).
4. Resolver deuda restante de `backend/TECHNICAL_DEBT.md` (#4, #5, #6, #7, #16).
