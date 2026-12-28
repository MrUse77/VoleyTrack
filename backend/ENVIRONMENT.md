# Backend local environment

This backend runs with Spring Boot and PostgreSQL for local development. Use Docker Compose for the database and Gradle for the application.

## Quick path

1. Copy the local environment template into `.env`.
2. Start PostgreSQL with `make db-up`.
3. Run the backend with `make run`.
4. Run tests with `make test`.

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

The `stringtype=unspecified` parameter in the JDBC URL is required so PostgreSQL accepts enum columns written through JDBC (see `TECHNICAL_DEBT.md` #5).

## Commands

| Command | Purpose |
| --- | --- |
| `make db-up` | Start local PostgreSQL. |
| `make db-down` | Stop local PostgreSQL. |
| `make db-logs` | Follow PostgreSQL logs. |
| `make run` | Run the Spring Boot backend. |
| `make test` | Run backend tests. |
| `make build` | Build the backend. |

## Test profile

Tests use an in-memory H2 database through the `test` profile, so `make test` does not require Docker or PostgreSQL.

Flyway is disabled in the test profile: `src/test/resources/application-test.properties` runs H2 with a hand-maintained `schema.sql` as the schema source (`spring.sql.init.mode=always`). The production migrations live in `src/main/resources/db/migration/` (`V1__esquema_inicial.sql`, `V2__alineacion.sql`, `V3__datos_por_equipo.sql`, `V4__evento_equipo.sql`, `V5__auth_usuarios.sql`, `V6__reconciliar_plantel.sql`); the default profile keeps `spring.flyway.enabled=true`. Because the H2 test schema can drift from the migrations, see `TECHNICAL_DEBT.md` #5 — a real-PostgreSQL run exposed that `V3` had left `jugadores.posicion NOT NULL` and no `miembro_plantel.posicion` (reconciled by `V6`; the H2 test schema already reflected the intended model, so it hid the drift).
