# Feature: Fase 5 — Operación mínima

**Status:** Fase 5 cerrada — 422 backend + 501 frontend tests verdes; CI remoto verde (run 52245574341); PR #145 abierto.
**Branch:** `feat/fase-5-operacion` (desde `main` `0e23a98`; issue #144).
**Fuentes:** `MVP.md` (Fase 5, M5.1..M5.5 y "Listo cuando") · `backend/TECHNICAL_DEBT.md` (#4, #5, #6, #7) · `AGENTS.md` · `backend/ENVIRONMENT.md`.

## Specs

### S1 — M5.1: Dockerfile + docker-compose

> Dockerfile multi-stage del backend + `docker-compose.yml` con app y PostgreSQL.

### S2 — M5.2: Actuator + health

> Actuator + `/actuator/health` (deuda #4).

### S3 — M5.3: CORS + perfiles dev/prod

> CORS para el frontend y perfiles `dev`/`prod` (`application-*.yml`), secretos por entorno.

### S4 — M5.4: CI en GitHub Actions

> CI en GitHub Actions: `./gradlew test` + `pnpm test`, lint y build (deuda #6).

### S5 — M5.5: Fidelidad de tests / PostgreSQL real

> Fidelidad de tests: Flyway habilitado en tests o Testcontainers con PostgreSQL real (deuda #5).

### S6 — Definición de terminado F5

> Listo cuando: `docker compose up` levanta app + base, `/actuator/health` da `UP` y el CI queda verde.

## Estado de partida (worktree `main` `0e23a98`, 2026-12-28)

- **Backend:** Spring Boot 4.1.0 / Java 21 / Gradle 9.5.1; tests H2 (401 verdes) con `spring.flyway.enabled=false` y `src/test/resources/schema.sql` (incluye `usuarios` y V5); migraciones Flyway `V1..V6` (`V6__reconciliar_plantel.sql` corrigió drift de V3 detectado en PostgreSQL real). `application.properties` con defaults de dev (DB local, `app.jwt.*`, `app.admin.*`), sin perfiles `application-*.yml`; sin `spring-boot-starter-actuator`; sin CORS; `SecurityConfig` con `.anyRequest().denyAll()`.
- **Frontend:** integrado en F4 (501 tests, lint/build verdes); Vite dev proxy `/api`→`http://localhost:8080` y `/ws`→`ws://localhost:8080`; sin `.env.example` (bloqueado por policy de archivos `.env*`; defaults `/api` y `/ws` documentados en README).
- **Docker/Compose:** existe `backend/docker-compose.yml` sólo con servicio `postgres` (`postgres:16-alpine`, puerto 5432, volumen, healthcheck); no hay `Dockerfile` de la app ni `.dockerignore`; hay contenedor local `voleytrack-postgres` corriendo.
- **CI:** no existe `.github/workflows/`.
- **Deuda:** #4 Actuator ausente; #5 H2/Flyway fidelity; #6 CI ausente; #7 docs actualizadas en F3/F4 (revisar al cierre); #16 defensas diferidas.

## Decisiones confirmadas (2026-12-28)

1. **Autoría:** el agente implementa producción, tests y documentación de Fase 5 (el usuario dijo «Empeza» tras ofrecer Fase 5 como siguiente paso). Un commit por tarea F5-X en `feat/fase-5-operacion`; issue #144; PR al cierre.
2. **Actuator:** `spring-boot-starter-actuator`; exponer sólo `health` (y `info` si útil); `show-details=never`; `GET /actuator/health` público sin token en `SecurityConfig`; no exponer otros endpoints. Respuesta `{"status":"UP"}`.
3. **Perfiles:** `application.properties` conserva configuración común; `application-dev.yml` y `application-prod.yml` (YAML) con `spring.profiles.default=dev` en common. `dev`: DB localhost con defaults, JWT/admin defaults de desarrollo, CORS `http://localhost:5173,http://127.0.0.1:5173`. `prod`: datasource/JWT/admin/CORS por variables de entorno sin secretos hardcodeados; `APP_JWT_SECRET`/`APP_ADMIN_*`/`APP_CORS_ALLOWED_ORIGINS`/`SPRING_DATASOURCE_*` documentados; compose setea entorno para arranque local. Tests con perfil `test` no cargan dev y siguen verdes.
4. **CORS:** propiedad `app.cors.allowed-origins` (lista separada por coma, default dev `http://localhost:5173,http://127.0.0.1:5173`), orígenes explícitos; métodos `GET,POST,PUT,DELETE,OPTIONS`; headers `Authorization,Content-Type`; `allowCredentials=false`; registrar `CorsConfigurationSource` y `.cors(withDefaults())` en `SecurityConfig` (preflight OPTIONS permitido; orígenes no permitidos rechazados); tests de preflight/GET real y origen inválido.
5. **Testcontainers:** dependencias Spring Boot Testcontainers + `org.testcontainers:postgresql`/`junit-jupiter`; test `@SpringBootTest` con `PostgreSQLContainer("postgres:16-alpine")` (misma imagen que compose), perfil/dynamic properties que fuerzan PostgreSQL + `spring.flyway.enabled=true` + `spring.sql.init.mode=never`, admin/JWT de test; `@Testcontainers(disabledWithoutDocker = true)` para no romper máquinas sin Docker pero correr en CI (ubuntu-latest tiene Docker). Verifica historia Flyway V1..V6, columnas clave (`miembro_plantel.posicion` presente, `jugadores.posicion` ausente, `usuarios.token_version`/`debe_cambiar_password`, `eventos.equipo_id`) y roundtrip real de repositorios (equipo/jugador/plantel/usuario). Deuda #5 se actualiza/cierra según cobertura real.
6. **Docker:** `backend/Dockerfile` multi-stage (builder JDK 21 con wrapper `./gradlew bootJar --no-daemon`; runtime JRE 21 Alpine, usuario no root, jar, puerto 8080, healthcheck opcional con wget a `/actuator/health`); `backend/.dockerignore`; extender `backend/docker-compose.yml` con servicio `app` (build `.`, perfiles/env prod, depends_on postgres healthy, puerto 8080, reinicio) manteniendo `postgres` actual; verificación real con proyecto/volumen/puertos temporales si 5432/8080 están ocupados; documentar `cd backend && docker compose up --build`.
7. **CI:** `.github/workflows/ci.yml` en push/PR; jobs backend (`./gradlew clean test`, Java 21 + Gradle cache; Testcontainers corre con Docker del runner) y frontend (`pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm build`; Node 22 + pnpm 12.6.0). Validar YAML localmente; si se pushea la rama se observa el run de Actions y se reporta.
8. **Alcance:** no se agregan features nuevas de dominio; se mantiene 401 backend / 501 frontend como base y se suman tests de F5. Docs al cierre: `MVP.md`, `AGENTS.md`, `README.md`, `backend/ARCHITECTURE.md`, `backend/ENVIRONMENT.md`, `backend/TECHNICAL_DEBT.md`, `odd/tasks/fase-5-operacion.md` y vault `VoleyTrack.md` si aplica.

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F5-1 | Actuator/health + perfiles dev/prod + CORS + tests | S2, S3 | `feat(ops): exponer health y configurar perfiles y cors` — **hecho** (`187c4a4`) |
| F5-2 | Testcontainers PostgreSQL/Flyway V1..V6 + deuda #5 | S5 | `test(db): validar flyway y repositorios contra postgres real` — **hecho** (`a9014a0`) |
| F5-3 | Dockerfile multi-stage + compose app+postgres + verificación | S1 | `chore(ops): dockerizar backend y compose con postgres` — **hecho** (`1ca6170`; tipo real `chore(ops)`, no `build(ops)`) |
| F5-4 | CI GitHub Actions backend/frontend + verificación | S4 | `chore(ops): ejecutar tests lint y build en actions` — **hecho** (`45b011e`; tipo real `chore(ops)`, no `ci(ops)`) |
| F5-5 | Cierre: docs, suite final, issue/PR | S6 | `docs(fase-5): cerrar operacion minima` — **hecho** (docs actualizadas; commit de docs por crear) |

Regla general: un commit por tarea, tests junto con el código, checks verdes antes de cada commit. El agente implementa producción/tests/docs; commits registrados en esta tabla.

### F5-1 — Actuator/health + perfiles + CORS

- [x] Agregar `spring-boot-starter-actuator`, exposición sólo health, property `management.endpoint.health.show-details=never`; permitir `GET /actuator/health` público en `SecurityConfig`; tests `/actuator/health` 200 `{"status":"UP"}` sin token (y que otras rutas actuator no queden expuestas).
- [x] Crear `application-dev.yml`/`application-prod.yml` con `spring.profiles.default=dev`; mover defaults dev a dev; prod exige env (DS URL/user/pass, `APP_JWT_SECRET`, `APP_ADMIN_*`, `APP_CORS_ALLOWED_ORIGINS`) sin secretos hardcodeados; tests de perfiles/propiedades y suite existente verde.
- [x] Agregar CORS configurable (`CorsConfigurationSource` + `.cors(withDefaults())` en `SecurityConfig`), `app.cors.allowed-origins`; tests de preflight/GET permitido y origen no permitido; `pnpm`/backend sin regresiones.
- [x] `./gradlew cleanTest test` verde (401 + nuevos).

### F5-2 — Testcontainers PostgreSQL / Flyway

- [x] Dependencias Testcontainers (Spring Boot Testcontainers + PostgreSQL + JUnit) y test `PostgresFlywayIntegrationTest` con `postgres:16-alpine`, `@Testcontainers(disabledWithoutDocker = true)`, Flyway real V1..V6 y properties de test dinámicas.
- [x] Verificar `flyway_schema_history` versiones 1..6 exitosas y columnas clave (V6: `miembro_plantel.posicion` presente NOT NULL, `jugadores.posicion` ausente; V5 auth; V4 evento equipo); roundtrip real de `EquipoRepositoryPort`/`JugadorRepositoryPort`/`PlantelRepositoryPort`/`UsuarioRepositoryPort` o equivalente.
- [x] Correr el test contra Docker local y suite completa; actualizar deuda #5 en feature doc/Log (se cierra o queda documentada la cobertura restante).

### F5-3 — Dockerfile + Compose

- [x] Crear `backend/Dockerfile` multi-stage y `backend/.dockerignore`; extender `backend/docker-compose.yml` con `app` + `postgres`, env/perfil prod, depends_on healthy, puerto 8080, volumen; documentar variables/arranque.
- [x] Verificar `docker build` y arranque real (idealmente `docker compose` con proyecto/puertos/volumen temporales si 5432/8080 están ocupados): contenedor app arriba, Flyway aplicado en Postgres del compose, `curl /actuator/health` → `UP`; limpiar contenedores/volúmenes temporales; reportar evidencia.

### F5-4 — CI GitHub Actions

- [x] Crear `.github/workflows/ci.yml`: jobs backend (checkout, JDK 21, gradle cache, `./gradlew clean test` con Docker disponible) y frontend (checkout, pnpm 12.6.0, Node 22, cache, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm build`).
- [x] Validar sintaxis YAML localmente y reproducir comandos de ambos jobs; si se pushea la rama, verificar `gh run`/estado del workflow y reportar (verde o causa si Actions no está disponible).

### F5-5 — Cierre de fase

- [x] `cd backend && ./gradlew clean test --no-daemon --console=plain` verde (**422 tests**, incluye `PostgresFlywayIntegrationTest` 6 tests con Docker local); `cd frontend && pnpm test && pnpm lint && pnpm build` verde (65 archivos / 501 tests); Docker/compose verificado (L4); CI validado localmente y run remoto verde en Actions (run 52245574341, L7).
- [x] Actualizar `MVP.md` (Fase 5 tildada + commits), `odd/tasks/fase-5-operacion.md` (checks + Log L6), `AGENTS.md`, `README.md`, `backend/ARCHITECTURE.md`, `backend/ENVIRONMENT.md`, `backend/TECHNICAL_DEBT.md` (#4/#5/#6/#7 resueltos; #16 sigue abierta), vault `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (bloque de estado + RNF operacionales).
- [x] Issue #144 + PR #145 `feat/fase-5-operacion → main` abiertos; run remoto de Actions verde (52245574341); issues abiertas revisadas (#118–#122, #140–#142, #5/#11).

## Log

- L1 — 2026-12-28 — «Ok, mergea» → PR #143 (Fase 4) mergeado en `main` `0e23a98`; issue #139 cerrada. Luego «Empeza» → inicio Fase 5: rama `feat/fase-5-operacion`, issue #144, feature doc y tasks F5-1..F5-5; el agente implementa producción/tests/docs.
- L2 — 2026-12-28 — F5-1 cerrado: `spring-boot-starter-actuator` con health público (`GET /actuator/health` 200 UP, show-details never, sólo health expuesto; otros actuator 401); perfiles `application-dev.yml` (default dev: DB localhost/JWT/admin/CORS 5173) y `application-prod.yml` (env obligatorias sin secretos hardcodeados); `CorsConfig` (`app.cors.allowed-origins`, métodos GET/POST/PUT/DELETE/OPTIONS, headers Authorization/Content-Type, sin credentials) + `.cors(withDefaults())`; tests nuevos: ActuatorHealth 4, Cors 6, Perfiles 4, ApplicationProperties 3. Backend suite: **416 tests verdes** (0 fallos). Pendiente ENVIRONMENT/docs en F5-5.
- L3 — 2026-12-28 — F5-2 cerrado: Testcontainers 2.0.5 (BOM Boot 4.1; artefactos `testcontainers-junit-jupiter`/`testcontainers-postgresql`) con `PostgresFlywayIntegrationTest` (6 tests): `postgres:16-alpine`, Flyway V1..V6 exitoso, invariantes de esquema V3/V5/V6 (`miembro_plantel.posicion` NOT NULL, sin `jugadores.posicion`/`dorsal`, auth y evento equipo), roundtrips reales equipo/jugador/plantel/usuario y unique email; JDBC URL requiere `stringtype=unspecified` (agregado con & al URL del contenedor) por binding de enums PG. Suite backend **422 tests verdes** (0 fallos/skipped con Docker local).
- L4 — 2026-12-28 — F5-3 cerrado: `backend/Dockerfile` multi-stage (JDK21 build con wrapper/cache + JRE21-alpine non-root, jar /app/app.jar, 8080, wget) y `.dockerignore`; `backend/docker-compose.yml` suma `app` (context ., `SPRING_PROFILES_ACTIVE=prod`, datasource Postgres compose con `?stringtype=unspecified`, secretos/admin/CORS por env, depends_on postgres healthy, healthcheck wget a `/actuator/health`, 8080:8080) manteniendo `postgres` intacto. Verificación real con proyecto/overlays temporales: image build 251MB, stack temporal arriba, Flyway aplicó V1..V6, `/actuator/health` UP 200, login admin 200; limpieza total y contenedor dev `voleytrack-postgres` intacto. Nota entorno local: buildx roto exige `DOCKER_BUILDKIT=0`/`COMPOSE_DOCKER_CLI_BUILD=0`; CI estándar no lo necesita.
- L5 — 2026-12-28 — F5-4 cerrado: `.github/workflows/ci.yml` en push(main)/PR con jobs backend (ubuntu-latest, JDK 21 Temurin, cache Gradle, `./gradlew clean test --no-daemon --console=plain`; Docker del runner corre Testcontainers) y frontend (pnpm 12.6.0 + Node 22 + cache pnpm, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm build`), concurrency/timeout/permissions contents:read. YAML parseado; tags de actions verificados (checkout@v7, setup-java@v6, setup-node@v7, pnpm/action-setup@v4); frontend 501 tests/lint/build y backend `clean test --no-daemon` 422 tests (Testcontainers incluido) verdes localmente. Run remoto de Actions pendiente de push de la rama al cierre.
- L6 — 2026-12-28 — **Fase 5 cerrada (F5-5, S6)**: commits de la fase desde `main` `0e23a98` — F5-1 `187c4a4` feat(ops) Actuator/perfiles/CORS, F5-2 `a9014a0` test(db) Testcontainers PostgreSQL/Flyway, F5-3 `1ca6170` chore(ops) Dockerfile+compose, F5-4 `45b011e` chore(ops) CI GitHub Actions — más el commit de docs de cierre (872 líneas authored antes de docs: 851 insertions / 21 deletions, `git diff main..HEAD --stat`). Suite final: **422 tests backend** (`./gradlew clean test --no-daemon --console=plain`, Testcontainers incluido con Docker local) + **501 tests / 65 archivos frontend** (test/lint/build verdes). Definición de terminado de S6: `docker compose up` levanta app+base verificada real (imagen 251MB, Flyway V1..V6, health UP 200, login admin 200; L4), `/actuator/health` UP público 200 con show-details never y otros actuator 401 (L2), CI con workflow validado localmente — **run remoto de Actions pendiente de verificación tras el push** (no se claims verde antes de observarlo). Operación: perfiles `dev` (default) / `prod` (env fail-fast), CORS `app.cors.allowed-origins`, Testcontainers 2.0.5 con `postgres:16-alpine` verifica Flyway V1..V6 + invariantes V3/V5/V6 + roundtrips, JDBC URL con `stringtype=unspecified` como requisito operacional. Caveat local: buildx roto en esta máquina exige `DOCKER_BUILDKIT=0`/`COMPOSE_DOCKER_CLI_BUILD=0`; CI/Docker estándar no lo necesita. Deuda: #4/#5/#6/#7 resueltas, #16 abierta. Slice boundary respetada: 4 commits de código + docs de cierre; PR `feat/fase-5-operacion → main` para abrir (issue #144). Follow-ups abiertos sin cambios: #118–#122, #140–#142, #5/#11.
- L7 — 2026-12-28 — CI remoto verificado verde en PR #145: run `52245574341` (`pull_request`, head `c9fbf7f`), jobs **Backend (Gradle test)** y **Frontend (pnpm test, lint, build)** en `success`. Rama pusheada con SSH; PR #145 abierto; `#144` se cierra al mergear.
