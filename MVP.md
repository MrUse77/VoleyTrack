# Plan MVP — VoleyTrack

> Guía de trabajo hacia el MVP. Estado de partida verificado al 2026-12-26; **Fase 4 cerrada (integración frontend, 2026-12-28)** y **Fase 5 cerrada (operación mínima, 2026-12-28)**. **MVP completo: backend + frontend + operación**; PR de Fase 5 por abrir (`feat/fase-5-operacion`, issue #144).
> Requisitos canónicos: `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF, RNF, RN + estado por RF).
> Arquitectura: `backend/ARCHITECTURE.md` · Deuda: `backend/TECHNICAL_DEBT.md` · Stack/estado: `AGENTS.md`.

## Decisiones de alcance (2026-12-19)

- **Fuera del MVP:** torneos; deshacer/corregir un punto; mails de creación de usuario y de cambio de contraseña (RF-16, RF-19).
- **Dentro del MVP:** sustituciones por API (RF-11); **estadísticas (RF-14), que es lo primordial del proyecto**; login y gestión de usuarios (RF-15, RF-17, RF-18; RNF-03/RNF-04).
- Escritura: admin y planillero autenticados. Lectura: invitado (pizarra y estadísticas).

## Definición de terminado (MVP viable)

1. Un admin crea equipos, jugadores, plantel y un partido.
2. El planillero elige el partido, arma la alineación, asigna el saque inicial, inicia el partido y registra puntos y sustituciones.
3. Un invitado ve la pizarra y las estadísticas actualizarse en vivo (≤ 1,5 s, RNF-01) y al finalizar el partido.
4. Login real con contraseñas hasheadas y rutas de escritura protegidas (RNF-03/RNF-04).
5. La app corre con `docker compose up` contra PostgreSQL real con Flyway y responde `/actuator/health`.
6. Golden path verificado en el frontend real (sin fixtures) y suites de test en verde.

> **Estado al cierre de Fase 5 (2026-12-28):** las 6 definiciones están cumplidas — (1)-(4) en Fases 0-4, (5) verificado con compose real (`cd backend && docker compose up --build`: app + PostgreSQL, Flyway V1..V6, `/actuator/health` UP, login admin 200) y (6) suites verdes (422 backend / 501 frontend) con golden path API/WS vía proxy de Vite. Limitación honesta heredada de F4: sin verificación visual en navegador gráfico (no hay Chromium/Playwright en el entorno); el golden path quedó verificado por HTTP/WS.

## Estado de partida

- **Backend:** dominio (27 clases con `Password`/`PasswordHasher`), persistencia (Flyway `V1`..`V5`), API REST de plantel, encuentro, partido en curso y estadísticas, WebSocket `/ws/partidos/*` (pizarra + estadísticas en el snapshot) y autenticación de usuarios (JWT/BCrypt con endpoints de login/logout/cambio/alta y rutas protegidas).
- **Modelo de plantel (2026-12-21):** el dorsal y la posición pertenecen a la membresía jugador↔equipo (`miembro_plantel.dorsal` y `miembro_plantel.posicion`), no a `jugadores`; un jugador puede tener dorsal y posición distintos en equipos distintos. `MiembroPlantel(jugador, dorsal, posicion)` es el record de dominio y `MiembroPlantelDTO` la vista por equipo.
- **Fase 0 cerrada (backend):** F0-1..F0-6 commiteados (`580e992`, `89b7700`, `46570ff`, `e74ea25`, `c5b62c6`, `3ba61e0`) y F0-7 documentado (deuda #2/#12); 275 tests verdes.
- **Fase 1 cerrada (backend):** F1-1..F1-7 commiteados (`15dbe26`, `9828d19`, `216fd3f`, `38adb8d`, `bc759fc`, `ca52797`, `46abf43`); golden path HTTP cubierto por `PartidoFlujoHttpIntegrationTest`; 322 tests verdes.
- **Fase 2 cerrada (backend):** F2-1..F2-4 commiteados (`09c07a0`, `8292d7c`, `9c5e9a8`, `65bd5f3`): proyección de estadísticas derivada de eventos (`Estadistica` + `GestorPizarra`), endpoint `GET /api/partidos/{id}/estadisticas`, estadísticas dentro de `PizarraEnVivoDTO`/WS y rollback RNF-02; 338 tests verdes. Deuda #16 (defensas) y `puntosJugados` futuro documentados.
- **Fase 3 cerrada (backend):** F3-1..F3-4 commiteados (`26798c5`, `c8a8661`, `81a4c31`, `8ef8da6`) y F3-5 documentado: JWT HS256 Bearer con revocación por `token_version` (`V5__auth_usuarios.sql`), contraseñas BCrypt (value object `Password` + `PasswordHasher` + adaptador), login/logout/cambio de contraseña y alta de planillero con clave temporal y cambio obligatorio (`UsuarioController`, `GestorUsuarios`, `GestorPlanillero`), rutas protegidas por roles con Spring Security (GETs y WS públicos), bootstrap del primer admin por entorno; 401 tests verdes.
- **Fase 4 cerrada (integración frontend):** F4-1..F4-7 commiteados en `feat/fase-4-integracion-frontend` (`859bc84`, `1a58695`, `275cb45`, `00c9d2c`, `0b22da6`, `08999a5`, docs de cierre) + fix backend `38de351` (migración `V6__reconciliar_plantel.sql`): capa `src/api` (axios + react-query) con auth JWT en `sessionStorage`, guards admin/scoring, páginas públicas/admin/scoring contra la API real, pizarra WS con reconexión y fallback REST, torneos ocultos del MVP; golden path real verificado contra PostgreSQL (backend 8080 + Vite 5173 con proxy). Detalle: `odd/tasks/fase-4-integracion-frontend.md`.
- **Fase 5 cerrada (operación mínima):** F5-1..F5-4 commiteados en `feat/fase-5-operacion` (`187c4a4` feat(ops) Actuator/perfiles/CORS, `a9014a0` test(db) Testcontainers PostgreSQL/Flyway, `1ca6170` chore(ops) Dockerfile+compose, `45b011e` chore(ops) CI GitHub Actions) + docs de cierre (F5-5): `Dockerfile` multi-stage + `docker-compose.yml` app+postgres verificados reales (imagen 251MB, Flyway V1..V6, health UP, login admin 200), `/actuator/health` público (show-details never), perfiles `dev`/`prod` con secretos por entorno, CORS configurable, Testcontainers con PostgreSQL real (deuda #5) y workflow CI backend+frontend (deuda #6; run remoto verde en PR #145, run 52245574341). 422 tests backend + 501 frontend verdes. Detalle: `odd/tasks/fase-5-operacion.md`.
- **Frontend:** UI real sin fixtures de runtime; `paginasSinFixtures.test.ts` escanea las páginas de producción. Torneos: páginas post-MVP sin backend, fuera de nav/rutas del MVP.

## Fases

### Fase 0 — Cerrar plantel (RF-1 .. RF-5)

> Plan detallado: [`odd/tasks/fase-0-plantel.md`](odd/tasks/fase-0-plantel.md).

Objetivo: CRUD de equipos, jugadores y plantel completo por API.

- [x] **M0.1** Terminar y commitear el WIP: `POST /api/equipos` (con jugadores), `POST /api/jugadores`, `GET /api/jugadores/{id}`, `GET /api/equipos/{id}/jugadores`; completar tests. (Commit `580e992`.)
- [x] **M0.2** Listados `GET /api/equipos` y `GET /api/jugadores`; `obtenerEquipo/obtenerEquipos/obtenerEquiposActivos` y `obtenerJugadores`. (Commit `89b7700`.)
- [x] **M0.3** RF-2/RF-4: edición de jugador y equipo (`PUT /api/jugadores/{jugadorId}` y `PUT /api/equipos/{equipoId}`, sin dorsal ni posición en jugador) — `46570ff`; baja lógica (`DELETE ...`) — `e74ea25`.
- [x] **M0.4** RF-5: endpoints para asignar/desasignar jugadores a un equipo con dorsal y posición (`POST /api/equipos/{equipoId}/jugadores` con `{jugadorId, dorsal, posicion}`, `DELETE .../{jugadorId}`) y actualizar datos del miembro (`PUT /api/equipos/{equipoId}/jugadores/{jugadorId}` con `{dorsal, posicion}`), usando `PlantelRepositoryPort` y `ResultadoAsignacion` (`OK`, `DORSAL_DUPLICADO`, `YA_EN_EL_PLANTEL`). (`c5b62c6`.)
- [x] **M0.5** Deuda #2: `equals`/`hashCode` de `Jugador` por UUID + test. (Incluido en `580e992`.)
- [x] **M0.6** Deuda #12: se documenta que `EquipoRepositoryPort.guardar` persiste sólo el equipo y que las membresías se escriben por `PlantelRepositoryPort` (ver `backend/TECHNICAL_DEBT.md` #12).

**Listo cuando:** un admin gestiona equipos, jugadores y planteles por API y los tests lo cubren.

### Fase 1 — Encuentro y registro en vivo (RF-6, RF-7, RF-11)

Objetivo: crear/listar partido, iniciarlo, anotar y registrar sustituciones por API.

- [x] **M1.1** RF-6: `POST /api/partidos` (equipo local, visitante, fecha y hora; validaciones de equipos y estado inicial). (Commit `15dbe26`.)
- [x] **M1.2** RF-7: `GET /api/partidos` (listado para selección del planillero; filtros mínimos por estado/fecha) y `GET /api/partidos/{id}`. (Commit `9828d19`.)
- [x] **M1.3** RF-11: endpoint de sustituciones por set (p. ej. `POST /api/partidos/{partidoId}/sets/{setId}/sustituciones`); validar RN-05/RN-06 (6 cambios por set, líbero no descuenta) y responder 409 con mensaje. (Commit `216fd3f`.)
- [x] **M1.4** Deuda #8: `ORDER BY num_set ASC` en `SetSpringDataRepository` (`findByPartidoIdOrderByNumSetAsc`) + test de recarga con 3 sets. (Commit `38adb8d`.)
- [x] **M1.5** Deuda #3: guardas en `PartidoMapper.toDomain` (error claro si falta un equipo, no NPE al anotar). (Commit `bc759fc`.)
- [x] **M1.6** Deuda #11: `Partido.iniciarSet()` rechaza partido `FINALIZADO` (o lado que ya alcanzó los sets para ganar) → `ReglaDeNegocioException` → 409 + test. (Commit `ca52797`.)
- [x] **M1.7** Deuda #9/#10: tests de ida y vuelta de `Sustitucion` y de rollback de `confirmarInicioPartido`. (Commit `46abf43`.)

**Listo cuando:** el golden path de backend funciona por HTTP (crear partido → iniciar → anotar → sustituir).

### Fase 2 — Estadísticas (RF-14) — prioridad del proyecto

Objetivo: estadísticas en vivo por categoría y por jugador derivadas de los eventos registrados.

- [x] **M2.1** Definir el modelo mínimo: por partido/set/equipo, puntos por categoría (ATK, BLOQ, SAQ, ENF); por jugador, totales y eficacias. Confirmar el detalle exacto contra RF-14 y la UI. (Decisiones en `odd/tasks/fase-2-estadisticas.md`; defensa diferida #16, `puntosJugados` en 0.)
- [x] **M2.2** Decidir proyección: calcular desde los eventos al leer (simple y siempre consistente) o persistir la proyección al confirmar el punto dentro de la transacción (RNF-02). Documentar la decisión. (Decisión: derivada al leer; sin tabla de estadísticas; `9c5e9a8`.)
- [x] **M2.3** Implementar el cálculo en dominio/application (`Estadistica` hoy es esqueleto) con tests por categoría, set y jugador. (`8292d7c` Estadistica + tests; `9c5e9a8` proyección en GestorPizarra + tests.)
- [x] **M2.4** Exponer endpoint (p. ej. `GET /api/partidos/{partidoId}/estadisticas`) con desglose por set y por jugador; evaluar si entra en la pizarra en vivo (`PizarraEnVivoDTO`) sin engordar el snapshot WS. (`9c5e9a8` endpoint; `65bd5f3` estadísticas en PizarraEnVivoDTO/WS.)
- [x] **M2.5** Verificar consistencia: si falla la estadística, el punto no queda a medias (RNF-02, mismo rollback). (`65bd5f3` test de integración: tras rollback las estadísticas quedan en cero.)

**Listo cuando:** el espectador obtiene estadísticas coherentes con el marcador y los eventos tras N puntos y al finalizar el partido.

### Fase 3 — Autenticación y usuarios (RF-15, RF-17, RF-18; RNF-03/RNF-04)

Objetivo: login real, contraseñas hasheadas y rutas de escritura protegidas. **Sin mails.**

- [x] **M3.1** Definir mecanismo de sesión/token y roles admin/planillero/invitado: JWT HS256 Bearer con claim `ver` contra `usuarios.token_version` (`V5__auth_usuarios.sql`); logout/cambio incrementan la versión e invalidan tokens previos. (`26798c5`, `c8a8661`.)
- [x] **M3.2** `spring-boot-starter-security`: hash de contraseñas (BCrypt vía dominio `Password`/`PasswordHasher`), protección de escrituras por rol y `debeCambiarPassword`; pizarra/WS y GETs quedan públicos para el invitado. (`c8a8661`.)
- [x] **M3.3** `GestorUsuarios` (login, logout, cambio de contraseña) y `GestorPlanillero` (alta con DNI, teléfono, email y clave temporal) sobre `UsuarioRepositoryPort`. (`c8a8661`, `81a4c31`.)
- [x] **M3.4** `UsuarioController`: `POST /api/usuarios/login`, `POST /api/usuarios/logout`, `PUT /api/usuarios/password` y `POST /api/usuarios/planilleros` (solo admin; 201 con `passwordTemporal` de una sola vez). (`c8a8661`, `81a4c31`.)
- [x] **M3.5** Primer admin por bootstrap (`AdminBootstrap` + `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD`, idempotente). Documentado en `backend/ENVIRONMENT.md`. (`8ef8da6`.)
- [x] **M3.6** Tests: login ok/inválidas, cambio de contraseña, escritura sin token → 401/403, clave nunca en claro ni en respuestas (36 auth + 6 planillero + 5 bootstrap); suite completa 401 tests verdes. (`c8a8661`, `81a4c31`, `8ef8da6`.)

**Fuera de alcance:** RF-16 y RF-19 (mails); `GestorEmail` sigue vacío.
**Listo cuando:** un planillero logueado anota; un anónimo no puede escribir pero sí ver pizarra y estadísticas.

### Fase 4 — Integración frontend ↔ backend

Objetivo: la UI real consume la API y el WebSocket; los fixtures salen del camino principal.

- [x] **M4.1** Ajustar la frontera: capa `src/api` habilitada en boundary (transporte/imports api/sesión sólo ahí); restricciones vigentes conservadas. (`859bc84`.)
- [x] **M4.2** Capa de datos: axios + react-query (`QueryClientProvider`), defaults `VITE_API_URL ?? "/api"` y `VITE_WS_URL ?? "/ws"`; proxy de Vite `/api` y `/ws` (`ws:true`) a `localhost:8080`. (`859bc84`.)
- [x] **M4.3** Auth: `LoginPage`/`ChangePasswordPage` reales, JWT en `sessionStorage` vía `src/api`, guards admin/scoring, 401→login y 403 must-change→change-password, logout. (`1a58695`.)
- [x] **M4.4** Admin: equipos, jugadores, plantel y partidos contra API (crear/listar; sin controles falsos donde no hay endpoint, p. ej. editar/borrar partido o staff). (`00c9d2c`.)
- [x] **M4.5** Scoring: selección de partido, preparación (set, alineaciones, saque inicial, inicio), puntos y sustituciones contra API. (`0b22da6`.)
- [x] **M4.6** Público: dashboard, listado, equipos/jugadores, pizarra en vivo por WebSocket (reconexión backoff + fallback a `GET /api/partidos/{id}/pizarra`) y estadísticas en vivo. (`275cb45`.)
- [x] **M4.7** Torneos: ocultos de navegación y rutas del MVP (las páginas quedan como exploración post-MVP). (`08999a5`.)
- [x] **Cierre (F4-7):** suites verdes (501 frontend / 401 backend), golden path real contra PostgreSQL + Vite proxy (expuso el drift de `V3`, corregido con `V6__reconciliar_plantel.sql`, `38de351`), docs y issue #139/PR preparados. Commit de docs de cierre.

**Listo cuando:** el golden path completo se puede hacer desde el navegador contra el backend real, con `pnpm test`, lint y build en verde. **Verificado:** golden path completo contra backend real vía proxy de Vite (limitación honesta: verificación HTTP/WS sin navegador visual, no hay Chromium/Playwright en el entorno).

### Fase 5 — Operación mínima (cerrada 2026-12-28)

> Plan detallado: [`odd/tasks/fase-5-operacion.md`](odd/tasks/fase-5-operacion.md).

- [x] **M5.1** `Dockerfile` multi-stage del backend + `docker-compose.yml` con app y PostgreSQL. (Commit `1ca6170`; verificación real con stack temporal: imagen 251MB, Flyway V1..V6, health UP, login admin 200.)
- [x] **M5.2** Actuator + `/actuator/health` (deuda #4 resuelta: sólo health expuesto, público, show-details never; otros actuator 401). (Commit `187c4a4`.)
- [x] **M5.3** CORS para el frontend y perfiles `dev`/`prod` (`application-*.yml`), secretos por entorno. (Commit `187c4a4`.)
- [x] **M5.4** CI en GitHub Actions: `./gradlew test` + `pnpm test`, lint y build (deuda #6 resuelta: workflow `.github/workflows/ci.yml` con Docker del runner para Testcontainers; validado localmente y run remoto verde en PR #145 (run 52245574341)). (Commit `45b011e`.)
- [x] **M5.5** Fidelidad de tests: Testcontainers con PostgreSQL real (deuda #5 resuelta: `PostgresFlywayIntegrationTest` verifica Flyway V1..V6 + invariantes V3/V5/V6 + roundtrips; H2 sigue para suite rápida). (Commit `a9014a0`.)
- [x] **Cierre (F5-5):** suites finales verdes (422 backend / 501 frontend), docs actualizadas (`MVP.md`, `AGENTS.md`, `README.md`, `backend/ARCHITECTURE.md`, `backend/ENVIRONMENT.md`, `backend/TECHNICAL_DEBT.md`, vault) y PR #145 abierto; CI remoto verde (run 52245574341).

**Listo cuando:** `docker compose up` levanta app + base, `/actuator/health` da `UP` y el CI queda verde. **Verificado:** compose real con app+postgres (health UP 200, Flyway V1..V6), `/actuator/health` UP y CI remoto verde en Actions (run 52245574341: Backend y Frontend success).

## Orden recomendado de arranque

1. Fase 0 — cerrar WIP, listados, edición/baja y plantel.
2. Fase 1 — crear/listar partido, endpoint de sustituciones y arreglos #8/#3/#11/#2.
3. Fase 2 — estadísticas.
4. Fase 3 — auth.
5. ~~Fase 4 — integración frontend~~ (cerrada; el golden path mínimo se hizo contra la Fase 4 completa).
6. ~~Fase 5 — operación~~ (cerrada; PR `feat/fase-5-operacion` por mergear).
7. Follow-ups abiertos: issues #118–#122, #140–#142 y #5/#11 (detalle en `AGENTS.md`); deuda restante #16 en `backend/TECHNICAL_DEBT.md`; post-MVP opcional (torneos, RF-16/RF-19).

## Preguntas pendientes

Al cierre de Fase 3 no quedan preguntas abiertas; para referencia, las anteriores quedaron resueltas así:

- Detalle exacto de métricas de RF-14: resuelto en Fase 2 (decisiones en `odd/tasks/fase-2-estadisticas.md`; defensas diferidas como deuda #16).
- ¿Pizarra y estadísticas públicas para invitados sin login? Sí: `GET /api/**` y el WS `/ws/partidos/*` quedan públicos; sólo las escrituras requieren token.
- ¿Cómo se aprovisiona el primer admin? Bootstrap al arrancar con `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD` (idempotente; defaults de desarrollo documentados en `backend/ENVIRONMENT.md`).
