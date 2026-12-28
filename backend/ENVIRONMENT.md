# Backend local environment

This backend runs with Spring Boot and PostgreSQL for local development. Use Docker Compose for the database and Gradle for the application.

## Quick path

1. Copy the local environment template into `.env`.
2. Start PostgreSQL with `make db-up`.
3. Run the backend with `make run` (or run the whole stack with `cd backend && docker compose up --build`).
4. Run tests with `make test` (needs Docker for the PostgreSQL fidelity tests).

## Local `.env` template

```env
POSTGRES_DB=voleytrack
POSTGRES_USER=voleytrack
POSTGRES_PASSWORD=voleytrack

SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/voleytrack?stringtype=unspecified
SPRING_DATASOURCE_USERNAME=voleytrack
SPRING_DATASOURCE_PASSWORD=voleytrack

APP_JWT_SECRET=change-me-at-least-32-bytes
APP_JWT_EXPIRATION_MINUTES=480
APP_ADMIN_EMAIL=admin@voleytrack.local
APP_ADMIN_PASSWORD=admin1234
```

## Authentication variables (Fase 3)

| Variable | Purpose | Default |
| --- | --- | --- |
| `APP_JWT_SECRET` | Secret for the HS256 signing key of the session JWTs (`app.jwt.secret`). | Development-only secret in `application.properties`; must be at least 32 bytes. Override in production. |
| `APP_JWT_EXPIRATION_MINUTES` | JWT time-to-live in minutes (`app.jwt.expiration-minutes`). | `480` (8 h). |
| `APP_ADMIN_EMAIL` | Email for the first ADMIN seeded at startup by `AdminBootstrap` (`app.admin.email`). | Development default `admin@voleytrack.local`; bootstrap is a no-op when the value is blank. Override in production. |
| `APP_ADMIN_PASSWORD` | Password for the first ADMIN; stored only as a BCrypt hash (`app.admin.password`). | Development default `admin1234`; never written to the logs. Override in production. |

The test profile leaves `app.admin.email`/`app.admin.password` blank on purpose, so test contexts do not bootstrap an admin unless a test configures them explicitly.

The `stringtype=unspecified` parameter in the JDBC URL is required so PostgreSQL accepts enum columns written through JDBC. This is an operational requirement for every PostgreSQL connection (dev, compose, tests); it is already built into the dev default URL and the compose datasource URL.

## Profiles (Fase 5)

- `application.properties` holds the **common** configuration only: `spring.profiles.default=dev`, Flyway enabled (`V1`..`V6`), actuator exposure (only `health`, `show-details=never`). It carries no DB, JWT, admin or CORS defaults.
- **`dev` (default):** `application-dev.yml` points to localhost PostgreSQL with `${SPRING_DATASOURCE_*:defaults}` overridable by env, plus development defaults for the JWT secret, first admin and CORS (`http://localhost:5173,http://127.0.0.1:5173`).
- **`prod`:** `application-prod.yml` resolves everything from environment variables without fallbacks — `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` and `APP_JWT_SECRET` are **required** (startup fails fast without them); `APP_JWT_EXPIRATION_MINUTES` defaults to 480 and `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD`/`APP_CORS_ALLOWED_ORIGINS` default to empty (bootstrap is a no-op and no cross-origin request is allowed until they are set). Activate with `SPRING_PROFILES_ACTIVE=prod` (the compose `app` service does this).
- Health endpoint in every profile: `GET /actuator/health` returns `200 {"status":"UP"}` (public, no token; only `health` is exposed).

## Environment variables (Fase 5)

| Variable | Purpose | `dev` default | `prod` behaviour |
| --- | --- | --- | --- |
| `SPRING_DATASOURCE_URL` | JDBC URL of PostgreSQL (`app.datasource`). | `jdbc:postgresql://localhost:5432/voleytrack?stringtype=unspecified` | **Required** — no default, fail fast. |
| `SPRING_DATASOURCE_USERNAME` | DB user. | `voleytrack` | **Required**. |
| `SPRING_DATASOURCE_PASSWORD` | DB password. | `voleytrack` | **Required**. |
| `APP_JWT_SECRET` | Secret for the HS256 signing key of the session JWTs (`app.jwt.secret`); must be at least 32 bytes. | Development-only secret in the profile. | **Required** — no default. |
| `APP_JWT_EXPIRATION_MINUTES` | JWT time-to-live in minutes (`app.jwt.expiration-minutes`). | `480` (8 h). | `480`. |
| `APP_ADMIN_EMAIL` | Email for the first ADMIN seeded at startup by `AdminBootstrap` (`app.admin.email`). | `admin@voleytrack.local`. | Empty default — bootstrap is a no-op; set it (with the password) to get the first ADMIN. |
| `APP_ADMIN_PASSWORD` | Password for the first ADMIN; stored only as a BCrypt hash, never logged. | `admin1234`. | Empty default. |
| `APP_CORS_ALLOWED_ORIGINS` | Comma-separated list of allowed cross-origin origins (`app.cors.allowed-origins`); never `*`. | `http://localhost:5173,http://127.0.0.1:5173`. | Empty default — every cross-origin request is rejected until set. |

The test profile leaves `app.admin.email`/`app.admin.password` blank on purpose, so test contexts do not bootstrap an admin unless a test configures them explicitly.

## Docker Compose (Fase 5)

```bash
cd backend && docker compose up --build   # postgres + app (perfil prod), health en /actuator/health
docker compose ps / logs -f app / down    # estado, logs, parada
```

`backend/docker-compose.yml` runs `postgres` (`postgres:16-alpine`, volume + healthcheck) and `app` (multi-stage `Dockerfile`, `SPRING_PROFILES_ACTIVE=prod`, datasource URL `jdbc:postgresql://postgres:5432/${POSTGRES_DB:-voleytrack}?stringtype=unspecified`, JWT/admin/CORS env with local defaults, `depends_on postgres healthy`, port 8080, wget healthcheck against `/actuator/health`). `POSTGRES_DB`/`POSTGRES_USER`/`POSTGRES_PASSWORD` and `APP_JWT_SECRET`/`APP_ADMIN_*`/`APP_CORS_ALLOWED_ORIGINS` are overridable from the shell or a `.env` next to the compose file.

## Commands

| Command | Purpose |
| --- | --- |
| `make db-up` | Start local PostgreSQL. |
| `make db-down` | Stop local PostgreSQL. |
| `make db-logs` | Follow PostgreSQL logs. |
| `make run` | Run the Spring Boot backend (dev profile). |
| `make test` | Run backend tests. |
| `make build` | Build the backend. |
| `cd backend && docker compose up --build` | Run the whole stack (PostgreSQL + app, prod profile). |

## CI (Fase 5)

`.github/workflows/ci.yml` runs on push to `main` and on PRs: a backend job (Temurin 21 + Gradle cache, `./gradlew clean test --no-daemon --console=plain`; the ubuntu runner's Docker runs the Testcontainers tests) and a frontend job (pnpm 12.6.0 + Node 22, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm build`).

## Test profile

Tests use an in-memory H2 database through the `test` profile (`src/test/resources/application-test.properties`, self-contained: H2 with a hand-maintained `schema.sql`, CORS default included, blank admin), so `make test` is fast and does not need PostgreSQL — only the fidelity tests below need Docker.

Schema fidelity against the real migrations is verified separately by `PostgresFlywayIntegrationTest` (Fase 5, debt #5 resolved): a Testcontainers `postgres:16-alpine` runs the real Flyway history `V1__esquema_inicial.sql`..`V6__reconciliar_plantel.sql`, asserts the schema invariants (V3/V5/V6: `miembro_plantel.posicion` NOT NULL, no `jugadores.posicion`, auth columns, `eventos.equipo_id`) and real repository roundtrips. It is annotated `@Testcontainers(disabledWithoutDocker = true)` — skipped where Docker is missing (e.g. a bare local machine), always run in CI. The JDBC URL needs `stringtype=unspecified` (PostgreSQL enum binding). The production migrations stay in `src/main/resources/db/migration/` and the default profile keeps `spring.flyway.enabled=true`; `V6__reconciliar_plantel.sql` exists because a real-PostgreSQL run exposed that `V3` had left `jugadores.posicion NOT NULL` and no `miembro_plantel.posicion` (reconciled by `V6`; the H2 test schema already reflected the intended model, so it hid the drift).
