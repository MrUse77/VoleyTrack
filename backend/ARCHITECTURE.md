# Backend Architecture: Hexagonal (Ports & Adapters)

The VoleyTrack backend follows a hexagonal architecture with a unified domain model. All business logic lives in `domain/`, orchestration in `application/`, and framework integration in `adapter/`.

## Quick path

1. Domain classes go in `domain/`. All entities, value objects, and enums share the same package — no bounded-context separation.
2. Use cases (gestores) go in `application/gestor/`, implementing ports from `application/port/in/`.
3. Repository interfaces go in `application/port/out/`, implementations in `adapter/out/persistence/`.
4. REST controllers go in `adapter/in/web/`; security filters and config go in `adapter/in/security/`.
5. JWT issuance/validation (`TokenServicePort`) and password hashing (`PasswordHasher`) are ports implemented by adapters in `adapter/out/security/` (BCrypt + Auth0 java-jwt).

## Package structure

```
com.mrusedev.voleytrack/
├── domain/                         ← 27 classes: entities, value objects, enums (incl. Password, PasswordHasher)
├── application/
│   ├── port/
│   │   ├── in/                     ← use case interfaces
│   │   └── out/                    ← repository interfaces + TokenServicePort
│   ├── dto/
│   │   ├── in/                     ← request DTOs
│   │   └── out/                    ← response DTOs
│   ├── exception/                  ← RecursoNoEncontradoException, ReglaDeNegocioException,
│   │                                 CredencialesInvalidasException
│   └── gestor/                     ← use case implementations (GestorPartidoImpl, GestorPizarra,
│                                     GestorEquipo, GestorJugador, GestorUsuarios,
│                                     GestorPlanillero, GestorEmail)
├── adapter/
│   ├── in/
│   │   ├── web/                    ← REST controllers (Equipo, Jugador, Partido, PreparacionPartido,
│   │   │                             Set, Usuario) + ApiExceptionHandler
│   │   ├── security/               ← SecurityConfig, JwtAuthenticationFilter, ApiAuthenticationEntryPoint,
│   │   │                             ApiAccessDeniedHandler
│   │   ├── bootstrap/              ← AdminBootstrap (ApplicationRunner: seeds the first ADMIN from app.admin.*)
│   │   └── websocket/              ← WebSocket endpoint (/ws/partidos/*) + connection lifecycle
│   ├── websocket/                  ← channel infrastructure shared by both sides: session registry, JSON contract, welcome frame
│   └── out/
│       ├── persistence/            ← JDBC repositories, Spring Data adapters
│       ├── security/               ← BCryptPasswordHasher (PasswordHasher), JwtTokenService (TokenServicePort)
│       └── websocket/              ← live board push: `NotificadorPizarraPort` implementation
└── VoleytrackApplication.java
```

## Package rules

| Rule | Rationale |
|------|-----------|
| No root-level framework packages | Do not create `controllers/`, `services/`, or `repositories/` at root. |
| Hexagonal layers only | `domain/`, `application/`, and `adapter/` are the three top-level packages. |
| Domain classes share one package | All 25 entities, value objects, and enums live in `domain/` with zero cross-package imports. |
| Ports define contracts | `application/port/in/` for use cases, `application/port/out/` for infrastructure dependencies. |
| Adapters implement ports | `adapter/in/web/` exposes REST, `adapter/out/persistence/` talks to the database, `adapter/out/security/` implements the auth ports (`BCryptPasswordHasher` for domain `PasswordHasher`, `JwtTokenService` for `application/port/out/TokenServicePort`). |
| Auth is a filter concern | `JwtAuthenticationFilter` (`adapter/in/security/`) validates the `Authorization: Bearer <jwt>` token (HS256, claim `ver` vs `usuarios.token_version`) and the must-change-password restriction; 401/403 use the same `ApiError` JSON shape via `ApiAuthenticationEntryPoint`/`ApiAccessDeniedHandler`. |
| The domain owns password hashing as a contract | `Password` is an immutable value object wrapping the hash (`crear`/`desdeHash`/`verificar`, `toString()` masks as `Password(***)`); the pure interface `PasswordHasher` lives in `domain/` and Spring Security's BCrypt stays in `adapter/out/security/`. |
| Shared channel infrastructure lives in `adapter/websocket/` | The session registry, the wire JSON and the welcome frame are used by the entry point and the publisher alike, and they are not port implementations. Keeping them in a neutral sibling package stops `adapter/in` from importing `adapter/out` (and the reverse); both sides depend downwards instead. Never put framework types such as `WebSocketSession` in `application/port/in`. |
| Projections are coined by an expert object | `GestorPizarra` is the Information Expert for the live-board projection (RF-13/RF-14): it builds `PizarraEnVivoDTO` and never sends or persists it. |
| Push side effects run after commit | `NotificadorPizarraPortImpl` registers a `TransactionSynchronization` and publishes on `afterCommit`: a rolled-back point is never broadcast. |
| Root application class stays put | `com.mrusedev.voleytrack.VoleytrackApplication` remains at the root package. |
| Roster is written through `PlantelRepositoryPort` | `EquipoRepositoryPortImpl.guardar` persists only the team row; memberships (dorsal + posición) go through `PlantelRepositoryPort` and are rehydrated on load. |
| Migrations are append-only | Fixed migrations are never edited in place: schema drift is reconciled with a new `Vn` migration (see `V6__reconciliar_plantel.sql`). |

## Data flow

```text
adapter/in/web → application/port/in → application/gestor → domain
                                          │
                                          ▼
                                   application/port/out → adapter/out/persistence

application/gestor → application/port/out (NotificadorPizarraPort) → adapter/out/websocket → adapter/in/websocket sessions

adapter/in/security (JwtAuthenticationFilter) → domain PasswordHasher + application/port/out (TokenServicePort)
                                                → adapter/out/security (BCrypt, JWT HS256)
adapter/in/bootstrap (AdminBootstrap) → UsuarioRepositoryPort + PasswordHasher
```

**Snapshot invariant:** every WebSocket frame carries the full `PizarraEnVivoDTO`, never a delta. A client's board is a snapshot that converges to the database state, so lost frames, reconnects, and restarts heal on the next snapshot or `GET /partidos/{id}/pizarra` — no event replay or compensation messages.

## Authentication & users (Fase 3)

- **Tokens:** JWT HS256 (`Authorization: Bearer <jwt>`, default 8 h via `app.jwt.*`); logout and password change bump `usuarios.token_version` (`V5__auth_usuarios.sql`), so the claim `ver` invalidates every previously issued token for that user.
- **Roles:** `SecurityConfig` keeps every `GET /api/**` and the WS `/ws/partidos/*` public for the guest; team/player catalog writes are ADMIN-only, match/set/point writes and password change are ADMIN or PLANILLERO, and `POST /api/usuarios/planilleros` is ADMIN-only. A user with `debeCambiarPassword=true` may only use `PUT /api/usuarios/password` and `POST /api/usuarios/logout`.
- **Passwords:** stored only as BCrypt hashes; the domain value object `Password` owns creation/verification through the pure `PasswordHasher` interface — no framework types leak into `domain/`.
- **Bootstrap:** `AdminBootstrap` (`adapter/in/bootstrap/`) runs at startup and seeds the first ADMIN from `app.admin.email`/`app.admin.password` (env `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD`) when none exists; idempotent, never logs the password.
- **Mails out of MVP:** `GestorEmail` stays an empty no-op (RF-16/RF-19); the temporary planillero password is returned once in the 201 of the alta instead of being emailed.

## Migrations (Flyway)

Production schema source: `src/main/resources/db/migration/` — `V1__esquema_inicial.sql`, `V2__alineacion.sql`, `V3__datos_por_equipo.sql`, `V4__evento_equipo.sql`, `V5__auth_usuarios.sql`, `V6__reconciliar_plantel.sql`. Applied migrations are never rewritten: `V6` exists because a real-PostgreSQL run (Fase 4 golden path) exposed that `V3` had left `jugadores.posicion NOT NULL` behind and never added `miembro_plantel.posicion`; `V6` reconciles the roster model (`ALTER TABLE miembro_plantel ADD COLUMN IF NOT EXISTS posicion`, backfill from `jugadores`, `SET NOT NULL`, then `DROP COLUMN jugadores.posicion`). The hand-maintained H2 test schema already had `posicion` in `miembro_plantel` and no `posicion` in `jugadores`, so it never showed this drift (see `TECHNICAL_DEBT.md` #5 for the H2-vs-Flyway fidelity gap).

## Domain model (27 classes)

| Category | Classes |
|----------|---------|
| Enums | `Posicion`, `EstadoPartido`, `EstadoSet`, `TipoFundamento`, `TipoSustitucion`, `TipoLado`, `RolUsuario` |
| Match | `Partido`, `SetPartido`, `Marcador`, `Cambios`, `CantSets`, `Lado` |
| Team | `Equipo`, `Jugador`, `MiembroPlantel`, `Alineacion`, `AlineacionJugador`, `ResultadoAsignacion` |
| Events | `Evento`, `Sustitucion` |
| Identity | `Usuario`, `Admin`, `Planillero`, `Password`, `PasswordHasher` |
| Projection | `Estadistica` |

`MiembroPlantel` (`record MiembroPlantel(Jugador jugador, int dorsal, Posicion posicion)`) is the roster membership: dorsal and posición belong to the membership, not to `Jugador`, so a player can have a different number and role in each team. `Equipo` owns `List<MiembroPlantel>`.

`EquipoRepositoryPortImpl.guardar` persists only the team row; memberships are written exclusively through `PlantelRepositoryPort` (`asignar`, `desasignar`, `actualizarMiembro`) and rehydrated with `listarActivosPorEquipo` when the team is loaded.

## Error taxonomy

Error handling is split across layers on purpose:

| Layer | Declares | Examples |
|---|---|---|
| `domain/` | **No exception types of its own.** Uses JDK exceptions: `IllegalStateException` for state invariants, `IllegalArgumentException` for invalid input or identity mismatches | `Partido.iniciarSet()`, `Alineacion.agregarJugador()`, `CantSets` |
| `application/exception/` | The taxonomy the use cases speak | `RecursoNoEncontradoException` (missing resource), `ReglaDeNegocioException` (business rule violated), `CredencialesInvalidasException` (bad login credentials → 401) |
| `adapter/in/web/` | The HTTP translation, in one place: `ApiExceptionHandler` | `RecursoNoEncontradoException` → 404, `ReglaDeNegocioException` → 409, `IllegalArgumentException` → 400 |

Rules:

- The domain never declares its own exception types, and never imports
  `application` or a framework.
- Use cases translate at the boundary when the JDK type is too coarse: a state
  invariant violated by the request becomes `ReglaDeNegocioException` (409), an
  invalid input stays `IllegalArgumentException` (400).
- Catch narrowly — `catch (IllegalStateException e)`, never
  `catch (RuntimeException e)`: a broad catch turns a legitimate 404 into a 409.
- Ownership guards run **before** the `try` that translates domain exceptions,
  and persistence stays **outside** it.
- A message a use case returns is part of the HTTP contract: if it is built, it
  has to reach the client.

## Checklist

- [ ] New code lives inside `domain/`, `application/`, or `adapter/`.
- [ ] Business rules stay in `domain/`; orchestration stays in `application/gestor/`; framework code stays in `adapter/`.
- [ ] Use cases implement an interface from `application/port/in/`.
- [ ] Repository calls go through an interface from `application/port/out/`.
- [ ] No `controllers/`, `services/`, or `repositories/` packages exist at the root.
