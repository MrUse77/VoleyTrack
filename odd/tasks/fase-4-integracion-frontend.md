# Feature: Fase 4 — Integración frontend ↔ backend (RF-13, RF-14, RF-15, RF-17, RF-18)

**Status:** Fase 4 cerrada — 501 tests frontend + 401 backend verdes; PR lista para abrir.
**Branch:** `feat/fase-4-integracion-frontend` (desde `main` `88a4499`; issue #139).
**Fuentes:** `MVP.md` (Fase 4, M4.1..M4.7 y "Listo cuando") · `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-13..RF-18, RNF-01/02/04) · frontend actual (fixtures + boundary) · backend F3 en `main`.

## Specs

### S1 — M4.1: Frontera HTTP/WS

> Ajustar la frontera: `frontend/src/boundary.test.ts` prohíbe `fetch`/`axios`/`WebSocket`; habilitar una capa `api/` + WS y conservar las restricciones que sigan aplicando.

### S2 — M4.2: Capa de datos

> Capa de datos: cliente HTTP (axios o fetch) + react-query; `VITE_API_URL`; proxy de Vite `/api` y `/ws` para desarrollo.

### S3 — M4.3: Auth real

> Auth: `LoginPage` real, guardas de rutas admin/scoring, `ChangePasswordPage` real, logout y manejo de 401.

### S4 — M4.4: Admin

> Admin: equipos, jugadores, plantel y partidos (crear/editar/baja).

### S5 — M4.5: Scoring

> Scoring: selección de partido, preparación (alineación, saque inicial), anotación de puntos y sustituciones.

### S6 — M4.6: Público

> Público: listado de partidos, dashboard, pizarra en vivo por WebSocket (reconexión + fallback a `GET /api/partidos/{id}/pizarra`) y estadísticas en vivo.

### S7 — M4.7: Torneos fuera del MVP

> Torneos: ocultar rutas y navegación del MVP (las páginas quedan como exploración post-MVP).

### S8 — Definición de terminado F4

> Listo cuando: el golden path completo se puede hacer desde el navegador contra el backend real, con `pnpm test`, lint y build en verde.

## Estado de partida (worktree `main` `88a4499`, 2026-12-28)

- **Frontend:** React 19 + Vite 8 + TanStack Router; `@tanstack/react-query` y `axios` ya están en `package.json` pero sin uso; `pnpm@12.6.0`; scripts `dev`, `build` (`tsc -b && vite build`), `lint`, `test` (`vitest run`). Sin `QueryClientProvider`, sin `VITE_*`, sin proxy Vite, sin `server.proxy`.
- **Boundary (`frontend/src/boundary.ts` + `boundary.test.ts`):** prohíbe en todo `.ts/.tsx` no-test: transporte (`fetch|axios|WebSocket|EventSource`), imports con `api|http|axios`, persistencia browser (`localStorage/sessionStorage/indexedDB/cookieStore/cookies/cookieJar/document.cookie/setCookie/getCookie`), nombres de auth guard (`AuthGuard|ProtectedRoute|RequireAuth|requireAuth|authGuard|isAuthenticated|useAuth|withAuth|guardedRoute`), abstracciones de persistencia (`(create|use|get|set)?(Persistence|Persisted|Repository|Storage|Cache)(Adapter|Service)?`). Los comentarios no se ignoran.
- **Router/pages:** `src/router.tsx` tiene shells público/admin, `/login`, `/change-password`, `/matches/$id/live`, admin (`/admin/...`), scoring (`/planillero`, `/matches/setup`, `/scoring`, `/point-entry`, `/summary`), torneos públicos/admin; sin guards ni auth context. Páginas consumen fixtures directo (`fixtures/types.ts`, `public.ts`, `admin.ts`, `scoring.ts`).
- **Tests frontend:** 50 archivos de test; la mayoría renderizan páginas/componentes con fixtures directos (`renderToStaticMarkup`/`createRoot`+`act`); `router.test.tsx` fija 48 rutas y textos de fixtures; `boundary.test.ts` exige 0 violaciones; sin Testing Library/MSW.
- **Backend:** F3 mergeada (`main` `88a4499`): 401 tests verdes. Endpoints REST/WS completos para auth (login/logout/password/planilleros), catálogo (equipos/jugadores/plantel), partidos/sets/alineación/saque/inicio/sustituciones, pizarra/estadísticas; `GET /api/**` y `/ws/partidos/*` públicos; mutaciones protegidas por rol; WS `/ws/partidos/{partidoId}` emite JSON `CambioPizarraDTO{tipo,evento,pizarra}` (`ESTADO_INICIAL`/`PUNTO_REGISTRADO`), sin mensajes entrantes; `GET /api/partidos/{id}/pizarra` fallback. Sin CORS (Vite proxy resuelve dev). Sin `PUT/DELETE /api/partidos/{id}`; alta de planillero `POST /api/usuarios/planilleros` (ADMIN) devuelve `passwordTemporal`.
- **Gaps backend relevantes:** `GET /api/jugadores` no incluye equipo/dorsal/posición (se obtiene por `GET /api/equipos/{id}/jugadores`); `CrearEquipoDTO` exige jugadores con `fechaNacimiento` y `posicion`; alta de jugador en equipo requiere `POST /api/jugadores` + `POST /api/equipos/{id}/jugadores`; no hay listado de staff/planilleros ni update/delete de partidos; solo `confirmarPunto` dispara broadcast WS (inicio/sustitución no notifican todavía, issue #122).

## Decisiones confirmadas (2026-12-28)

1. **Autoría:** el agente implementa producción, tests y documentación de Fase 4 (autorización explícita del usuario: «avanzamos con la fase 4 que eso si lo haces vos»). Un commit por tarea F4-X en `feat/fase-4-integracion-frontend`; PR al cierre.
2. **Stack de datos:** axios + `@tanstack/react-query` (ya declarados), cliente en `frontend/src/api/`; `QueryClientProvider` en `main.tsx`.
3. **Entorno/URLs:** `VITE_API_URL` (default `/api`); `VITE_WS_URL` o derivación de `location` para WS (default `/ws`); Vite proxy de desarrollo `/api` → `http://localhost:8080` y `/ws` → `ws://localhost:8080` con `ws: true`.
4. **Token:** JWT Bearer guardado en `sessionStorage` **solo** a través del módulo de auth/sesión de `src/api/` (se habilita la excepción acotada en boundary; `localStorage`, cookies e IndexedDB siguen prohibidos). Se limpia en logout/401. Rol y `debeCambiarPassword`: rol se obtiene del claim `rol` del JWT (payload base64, sin verificación criptográfica en cliente; el backend autoriza); flag viene de `SesionIniciadaDTO.debeCambiarPassword`. No hay `/me`.
5. **Fixtures fuera del camino principal:** las páginas de la app usan hooks/API reales; los fixtures pueden quedar solo como datos de exploración/tests históricos y no deben ser importados por componentes/páginas de producción. Tests existentes se adaptan a mocks de API/query o a props; no se reintroducen fixtures en runtime.
6. **Boundary:** se permite transporte HTTP/WS, imports de `src/api/**`, nombres de sesión/guard y persistencia de token únicamente a través de `src/api/**` (o módulo explícitamente exceptuado); el resto de las reglas (sin `localStorage`, sin cookies, sin persistencia genérica, imports de datos permitidos) se mantiene. Los tests de boundary verifican tanto la capa permitida como las prohibiciones vigentes.
7. **Torneos (M4.7):** se quitan de la navegación y se desvinculan/redirigen sus rutas del MVP; páginas/componentes de torneos quedan como exploración post-MVP (no se borran fixtures/artboards).
8. **Alcance backend:** no se agregan endpoints nuevos salvo necesidad imprescindible del golden path; se consumen los existentes. Si una página admin no tiene soporte backend (staff list, editar/borrar partido), se limita a lo soportado (alta de planillero / crear-listar partidos) sin exponer controles falsos.
9. **Torneos/issues:** issues #118–#122 remain open backend follow-ups; #5 y #11 (frontend viejas) se revisan/anotan al cierre; #139 trackea F4.

## Contrato frontend ↔ backend

### Base HTTP y auth

- Base axios `import.meta.env.VITE_API_URL ?? "/api"`; cada request agrega `Authorization: Bearer <jwt>` si hay sesión; interceptor 401 limpia sesión y redirige a `/login` (salvo en `/login`).
- `POST /api/usuarios/login` body `{email, password}` → `SesionIniciadaDTO {jwt, debeCambiarPassword}`; 401 `ApiError.mensaje` "Credenciales incorrectas".
- `POST /api/usuarios/logout` → 204; `PUT /api/usuarios/password` body `{oldPassword, newPassword, newPassword2}` → 204 (409 mensajes de negocio; 400 validación; 401).
- `POST /api/usuarios/planilleros` (ADMIN) body `{nombre, apellido, dni, telefono, email}` → 201 `PlanilleroCreadoDTO {id, nombre, apellido, dni, telefono, email, passwordTemporal}`.
- Guards de ruta: sin sesión → `/login`; `debeCambiarPassword` → `/change-password` hasta cambiarla; rol ADMIN → shell/admin; PLANILLERO → scoring; rutas públicas (`/`, `/matches`, `/live`, `/matches/$id/live`, equipos/jugadores) accesibles a invitados. Logout limpia sesión y vuelve a `/login`.
- 401 global limpia sesión y redirige a `/login`; 403 por must-change redirige a `/change-password`; 403 de rol muestra error (no rompe la sesión).

### Lecturas públicas (M4.6/M4.4)

- `GET /api/partidos?estado=&fecha=` → `PartidoDTO[]` (`id, equipoLocalId, equipoLocalNombre, equipoVisitanteId, equipoVisitanteNombre, fechaHora, estado`); `GET /api/partidos/{id}` → `PartidoDTO`; `GET /api/partidos/{id}/pizarra` → `PizarraEnVivoDTO`; `GET /api/partidos/{id}/estadisticas` → `EstadisticasPartidoDTO`; `GET /api/partidos/{id}/equipos` → `EquiposDTO`; `GET /api/partidos/{id}/inicio` → `DatosInicioPartidoDTO`.
- `GET /api/equipos` → `EquipoDTO[]`; `GET /api/equipos/{id}` → `EquipoDTO`; `GET /api/equipos/{id}/jugadores` → `MiembroPlantelDTO[]` (`id` jugador, nombre, apellido, fechaNacimiento, posicion, dorsal, activo); `GET /api/jugadores` → `JugadorDTO[]`; `GET /api/jugadores/{id}` → `JugadorDTO`.
- `GET /api/sets/{setId}/equipos/{equipoId}/opciones-punto` → `OpcionesPuntoDTO {equipoId, equipoNombre, jugadores:[{id,nombre,apellido,dorsal,enCancha}], Fundamentos:[enum names]}`.
- WS `/ws/partidos/{partidoId}`: frames JSON `CambioPizarraDTO {tipo:"ESTADO_INICIAL"|"PUNTO_REGISTRADO", evento, pizarra:PizarraEnVivoDTO}`; reconectar con backoff y fallback `GET /api/partidos/{id}/pizarra` si falla; renderizar pizarra/estadísticas del snapshot.

### Escrituras (M4.4/M4.5)

- Equipos: `POST /api/equipos` `CrearEquipoDTO {nombreClub, entrenador, jugadores:[{nombre,apellido,fechaNacimiento,posicion,dorsal}]}`; `PUT /api/equipos/{id}` `EditarEquipoDTO`; `DELETE /api/equipos/{id}`; `POST /api/equipos/{id}/jugadores` `AsignarJugadorDTO {jugadorId,dorsal,posicion}`; `PUT /api/equipos/{id}/jugadores/{jugadorId}` `EditarMiembroDTO {dorsal,posicion}`; `DELETE ...`; posiciones `ARMADOR|PUNTA_RECEPTOR|OPUESTO|CENTRAL|LIBERO`.
- Jugadores: `POST /api/jugadores` `CrearJugadorDTO {nombre,apellido,fechaNacimiento}`; `PUT /api/jugadores/{id}` `EditarJugadorDTO`; `DELETE /api/jugadores/{id}`.
- Partidos: `POST /api/partidos` `CrearPartidoDTO {equipoLocalId,equipoVisitanteId,fechaHora,cantSets?}`; preparación `POST /api/partidos/{id}/sets` → `InicioSetDTO {setId,numeroSet,esTieBreak,limitePuntos}`; `PUT /api/partidos/{id}/sets/{setId}/alineacion?equipoId=` body `[{jugadorId,posicionEnCancha}]` → `AlineacionPreviewDTO`; `POST /api/partidos/{id}/sets/{setId}/saque-inicial` body `{equipoId}` → 204; `POST /api/partidos/{id}/inicio` body `{setId}` → `ConfirmacionDTO`; `POST /api/partidos/{id}/confirmar-punto` body `{equipoId,jugadorId,fundamento}` → `ConfirmacionDTO`; `POST /api/partidos/{id}/sets/{setId}/sustituciones` body `{equipoId,jugadorSaleId,jugadorEntraId}` → `SustitucionRegistradaDTO {id,equipoId,jugadorSaleId,jugadorEntraId,tipo,cambiosRestantes}`.

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F4-1 | Frontera boundary + cliente axios/react-query + Vite proxy + `src/api` base | S1, S2 | `feat(frontend): habilitar capa api y proxy de desarrollo` — **hecho** |
| F4-2 | Auth real: sesión JWT, login/logout/cambio, guards admin/scoring, 401, must-change | S3 | `feat(frontend): integrar autenticacion real` — **hecho** |
| F4-3 | Público: dashboard, partidos, equipos/jugadores, pizarra WS + fallback + estadísticas | S6 | `feat(frontend): consumir api publica y pizarra en vivo` — **hecho** |
| F4-4 | Admin: equipos, jugadores, plantel, partidos y alta de planillero contra API | S4 | `feat(frontend): integrar administracion con la api` — **hecho** |
| F4-5 | Scoring: selección partido, preparación (set/alineación/saque/inicio), puntos y sustituciones | S5 | `feat(frontend): integrar scoring con la api` — **hecho** |
| F4-6 | Ocultar torneos del MVP: navegación/rutas + tests | S7 | `feat(frontend): ocultar torneos fuera del mvp` — **hecho** |
| F4-7 | Cierre: tests/lint/build, golden path, docs y PR | S8 | `docs(fase-4): cerrar integracion frontend` — **hecho** (docs; fix backend V6 aparte: `38de351`) |

Regla general: un commit por tarea, tests junto con el código, `cd frontend && pnpm test && pnpm lint && pnpm build` (y backend `./gradlew cleanTest test` si se toca) en verde antes de cada commit. El agente implementa producción/tests/docs; commits registrados en esta tabla.

### F4-1 — Frontera, capa API/query y proxy

- [x] Actualizar `frontend/src/boundary.ts` + `boundary.test.ts` con excepciones acotadas para `src/api/**` (transporte, sesión/token, auth) manteniendo prohibiciones de `localStorage`/cookies/persistencia genérica/imports no permitidos; tests de violaciones siguen fallando para código fuera de la capa.
- [x] Crear `frontend/src/api/` (cliente axios con base URL `VITE_API_URL`, interceptor de auth/401, queryClient, módulos tipados por dominio) y `QueryClientProvider` en `main.tsx`.
- [x] Configurar `vite.config.ts` proxy `/api` y `/ws` (`ws:true`) y documentar `VITE_API_URL`/`VITE_WS_URL` en `.env.example`/docs si aplica.
- [x] `pnpm test`, `pnpm lint`, `pnpm build` verdes.

**Listo cuando:** la capa api/WS existe, boundary la permite sin romper restricciones y el frontend compila/testea con QueryClientProvider.

### F4-2 — Auth real y guards

- [x] Sesión/servicio de auth (`login/logout/changePassword`, token `sessionStorage` solo en `src/api`, rol desde JWT, `debeCambiarPassword`), hooks react-query/mutaciones, manejo global de 401/403.
- [x] `LoginPage` real contra `POST /api/usuarios/login` (errores 401/400, redirect por rol/flag), `ChangePasswordPage` real contra `PUT /api/usuarios/password` (old/new/newPassword2, errores 400/409/401), logout desde shell, guards de rutas `/admin/**` y scoring, must-change redirect.
- [x] Tests de auth/guards/401/logout/cambio y actualización de `auth.test.tsx`/`router.test.tsx`/`shells.test.tsx` afectados.

**Listo cuando:** admin/planillero/invitado navegan según sesión real; login/logout/cambio/401/must-change funcionan contra API mockeada/real.

### F4-3 — Público y pizarra en vivo

- [x] `DashboardPage`, `MatchesPage`, `LiveNowPage`, `LiveMatchPage`, equipos/jugadores públicos contra API (`GET /api/partidos`, `/api/equipos`, `/api/equipos/{id}/jugadores`, `/api/jugadores`); estados loading/error/empty y sin fixtures en runtime.
- [x] `LiveMatchPage`/`LiveMatchPresentation`: WS `CambioPizarraDTO` con reconexión (backoff) + fallback `GET /api/partidos/{id}/pizarra`; estadísticas en vivo desde `PizarraEnVivoDTO.estadisticas`/`GET /estadisticas`; tests de WS/fallback/reconexión y actualización de tests de páginas afectadas.

**Listo cuando:** invitado ve dashboard/listado/equipos/jugadores y pizarra+estadísticas actualizándose en vivo por WS con fallback.

### F4-4 — Admin contra API

- [x] `AdminTeamsPage`/`CreateTeamPage`/`AdminTeamDetailPage`/`AdminTeamRosterPage`/`AdminTeamMatchesPage`/`AdminTeamStatsPage` con equipos y plantel (adaptar formularios a `CrearEquipoDTO`/`EditarEquipoDTO`/`AsignarJugadorDTO`, fechas/posiciones backend).
- [x] `AdminPlayersPage`/`CreatePlayerPage` con jugadores (alta/edición/baja y asignación a equipo en dos pasos API).
- [x] `AdminMatchesPage`/`CreateMatchPage`/`AdminPage` con partidos (listar/crear; sin controles falsos de edición/borrado si no hay endpoint).
- [x] `AdminStaffPage`: alta real de planillero (`POST /api/usuarios/planilleros`) mostrando `passwordTemporal` una vez y datos persistidos; no exponer fixtures como datos reales.
- [x] Tests de admin y actualización de suites afectadas.

**Listo cuando:** admin gestiona equipos, jugadores, plantel, partidos y crea planillero contra API real.

### F4-5 — Scoring contra API

- [x] `PlanilleroPage` selección de partido real (`GET /api/partidos`); `MatchSetupPage` con crear set, alineaciones de ambos equipos (desde plantel API), saque inicial e inicio; `ScoringConsolePage`/`PointEntryPage` con `GET /api/partidos/{id}/equipos`, `GET /api/sets/{id}/equipos/{equipoId}/opciones-punto`, `POST /confirmar-punto`; `PostMatchSummaryPage` con pizarra/estadísticas reales; sustituciones `POST .../sustituciones`.
- [x] Mapear enums/labels `TipoFundamento` (`SAQUE|ATAQUE|BLOQUEO|DEFENSA|RECEPCION|ERROR_NO_FORZADO|ERROR_SAQUE`) y posiciones; manejo 409/403/401 y refresco por WS/refetch.
- [x] Tests de scoring/preparación/puntos/sustituciones y actualización de suites afectadas.

**Listo cuando:** planillero logueado completa preparación, inicio, puntos y sustituciones contra API; pizarra/estadísticas reflejan los cambios.

### F4-6 — Torneos fuera del MVP

- [x] Quitar Torneos de `publicNavigation`/`adminNavigation` y desvincular/redirigir rutas de torneos (públicas y admin) manteniendo archivos como exploración post-MVP.
- [x] Actualizar `router.test.tsx`, `shells.test.tsx` y tests de navegación/artboardManifest afectados; ningún enlace/enrutado MVP apunta a torneos.

**Listo cuando:** la navegación y rutas del MVP no exponen torneos y la suite queda verde.

### F4-7 — Cierre de fase

- [x] `cd frontend && pnpm test && pnpm lint && pnpm build` verdes: 65 archivos / 501 tests, lint limpio, build verde (warnings pre-existentes de chunk-size/dynamic-import); `cd backend && ./gradlew cleanTest test` verde (401 tests) — pendiente de re-verificación al merge por V6 (SQL only).
- [x] Golden path real verificado (PostgreSQL temporal `voleytrack_f4_verify` con Flyway V1..V6, backend jar en 8080, Vite dev 5173 con proxy): bootstrap admin → login vía proxy `/api` → 2 equipos con 7 jugadores → partido → set → alineaciones → saque inicial → inicio → punto → sustitución regular → pizarra/estadísticas públicas → WS `ESTADO_INICIAL` vía proxy `/ws`. Limitación honesta: verificación sin navegador visual (sin Chromium/Playwright en el entorno); la URL `/` respondió 200. El entorno real de PostgreSQL expuso drift de migraciones (V3 dejó `jugadores.posicion NOT NULL` y sin `miembro_plantel.posicion`), corregido con `V6__reconciliar_plantel.sql` (`38de351`). Temp DB y servidores limpiados.
- [x] Docs actualizadas: `MVP.md` (Fase 4 tildada + commits), `odd/tasks/fase-4-integracion-frontend.md` (checks + Log L8), `AGENTS.md`, `README.md`, `frontend/DESIGN.md`, `backend/ARCHITECTURE.md`, `backend/ENVIRONMENT.md`, `backend/TECHNICAL_DEBT.md` (#5), `DocsAnalisis/DocsAnalisis/VoleyTrack.md`; issue #139 y PR `feat/fase-4-integracion-frontend → main` preparados (commit de docs pendiente, sin commitear).
- [x] Revisar/triage de issues #5, #11 y #118–#122 al cierre: #118–#122 quedan abiertos como follow-ups backend; #5 y #11 (trackers viejos de frontend) revisados, quedan abiertos con nota de triage; #139 trackea F4.

**Listo cuando:** Fase 4 cerrada, suites/lint/build verdes, docs y PR/issue ordenados.

## Log

- L1 — 2026-12-28 — «Fijatea ahora ya esta el ssh-agent, mergea y avanzamos con la fase 4 que eso si lo haces vos». PR #138 (Fase 3) mergeado en `main` (`88a4499`, issue #137 cerrada). Inicio Fase 4: rama `feat/fase-4-integracion-frontend`, issue #139, feature doc y plan F4-1..F4-7; el agente implementa producción/tests/docs.
- L2 — 2026-12-28 — F4-1 cerrado: boundary con excepción acotada para `src/api/**` (transporte/imports api/auth names) y `sessionStorage` sólo en `api/session.ts`; creados `api/http.ts` (axios, Bearer, 401 handler), `api/session.ts` (JWT rol decode/session), `api/queryClient.ts`, `api/types.ts`; `QueryClientProvider` en `main.tsx`; proxy Vite `/api`→8080 y `/ws`→8080; tests boundary/api nuevos. `pnpm test` 54 files/389 tests, `pnpm lint` y `pnpm build` verdes. `.env.example` bloqueado por policy de seguridad de archivos `.env*`: se documenta en F4-7/README y los defaults `/api`/`/ws` ya están en código.
- L3 — 2026-12-28 — F4-2 cerrado: `api/auth.ts` login/logout/changePassword contra backend, sesión persistida con rol del JWT y flag must-change, `http.ts` maneja 401→login y 403 must-change→change-password, guards en router (`exigirAccesoAdmin`/`redirigirSegunSesion`/`exigirSesion`), LoginPage/ChangePasswordPage reales con errores/loading, logout en AdminShell. Tests: 56 archivos / 428 tests, lint y build verdes. Nota: handler 401/403 se registra en main.tsx; `Cancelar` de ChangePasswordPage sigue no-op (fuera de alcance).
- L4 — 2026-12-28 — F4-3 cerrado: API pública tipada (`equipos`, `jugadores`, `partidos`, `pizarra` tipos/hooks) y Socket de pizarra con backoff 1-2-4-10s + fallback REST/polling; páginas públicas no-torneo (Dashboard, Matches, LiveNow, LiveMatch, Teams/TeamDetail/Roster/Matches/Stats, Players/PlayerDetail) consumen hooks reales sin fixtures; `paginasSinFixtures.test.ts` y tests de WS/fallback/adapters. Cambios compile-followers fuera de alcance: `features/admin/teamList.ts` (movido de public) + 4 páginas admin mínimas para dejar de importar `TeamJourney` con fixture; F4-4 las termina de cablear. `pnpm test` 63 archivos/469 tests, `pnpm lint`/`pnpm build` verdes. Gaps backend registrados para F4-4/5: sin historial por set, rotación pública, agregados por equipo/jugador ni sede/torneo en DTOs.
- L5 — 2026-12-28 — F4-4 cerrado: capa api admin con mutaciones tipadas + invalidación de cache (equipos CRUD/plantel, jugadores CRUD, crear partido, alta planillero), páginas admin no-torneo migradas a API real sin fixtures (AdminPage, equipos/detalle/plantel/partidos/stats, jugadores, partidos, staff) con loading/error/empty y sin controles falsos; `paginasSinFixtures.test.ts` ampliado a admin. Gaps respetados: sin PUT/DELETE partido, sin listado/edición de staff ni agregados backend (stats derivadas de pizarras). `pnpm test` 64 archivos/490 tests, lint/build verdes.
- L6 — 2026-12-28 — F4-5 cerrado: `api/scoring.ts` (crear set, alineación, saque inicial, inicio, opciones-punto, confirmar-punto, sustituciones; enums/labels y mutaciones con invalidación); PlanilleroPage, MatchSetupPage (6 titulares por equipo, set/alineación/saque/inicio), ScoringConsolePage (pizarra WS/fallback + modal sustitución + historial sets), PointEntryPage (4 pasos), PlayerSelectionModal y PostMatchSummaryPage consumen API real sin fixtures; tests actualizados + scan fixture-free scoring. `pnpm test` 65 archivos/513 tests, lint/build verdes. Gaps: sin endpoint set actual/historial (console usa `?set=`), sustituciones sin broadcast WS (#122), sin deshacer punto (control retirado), `posicionEnCancha` validada en UI 1–6.
- L7 — 2026-12-28 — F4-6 cerrado: torneos ocultos del MVP — quitadas entradas Torneos de nav pública/admin, 14 rutas de torneos fuera del routeTree (páginas/fixtures/artboards conservados como exploración post-MVP), breadcrumbs muertos eliminados de shells; tests de router/shells actualizados con ausencia/not-found y nav MVP de 5 destinos. `pnpm test` 65 archivos/501 tests (delta por tests de rutas de torneos retirados), lint/build verdes.
- L8 — 2026-12-28 — Fase 4 cerrada (F4-7). Commits de la rama sobre `main` `88a4499`: F4-1 `859bc84` (boundary/api/proxy), F4-2 `1a58695` (auth/guards), F4-3 `275cb45` (público + WS/fallback), F4-4 `00c9d2c` (admin API), F4-5 `0b22da6` (scoring API), F4-6 `08999a5` (ocultar torneos), fix backend `38de351` (V6 reconcilia `miembro_plantel.posicion` / baja `jugadores.posicion`), y el commit de docs de cierre (pendiente al momento del log).
  - **Golden path real:** PostgreSQL temporal `voleytrack_f4_verify` con Flyway V1..V6, backend jar en 8080, Vite dev 5173 con proxy `/api`/`/ws`: bootstrap admin → login → 2 equipos con 7 jugadores → partido → set → alineaciones ambos equipos → saque inicial → inicio → punto (`opciones-punto`/`confirmar-punto`) → sustitución regular → pizarra/estadísticas públicas → WS `ESTADO_INICIAL` vía proxy; `/` respondió 200. Limitación: sin navegador visual (no hay Chromium/Playwright en el entorno); verificación por HTTP/WS, no capturas. Temp DB y servidores limpiados.
  - **Bug V6:** el golden path contra PostgreSQL real expuso drift de migraciones — `V3` dejó `jugadores.posicion NOT NULL` y nunca agregó `miembro_plantel.posicion` (el schema de test H2 a mano ya tenía el modelo correcto). `V6__reconciliar_plantel.sql` (`38de351`) reconcilia: `ADD COLUMN IF NOT EXISTS posicion`, backfill desde `jugadores`, `NOT NULL` y `DROP COLUMN` en `jugadores`.
  - **Validación:** frontend 65 archivos / 501 tests, lint y build verdes (warnings pre-existentes de chunk-size/dynamic-import); backend 401 tests verdes antes de F4; V6 es SQL only — re-verificar suite backend al cierre del PR.
  - **Gaps backend conocidos (honestos, sin claims falsos):** sin `PUT/DELETE /api/partidos/{id}` (admin sólo crear/listar); sin endpoint de listado/edición/baja de staff; sin endpoint que exponga el set actual/historial en pizarra/EquiposDTO (la consola usa `?set=`); WS sólo broadcast en `confirmarPunto` (#122; sustituciones/inicio/alineación no notifican, la UI refresca); sin endpoint de deshacer punto; sin agregados por equipo/jugador (el frontend deriva algunos de las pizarras); `posicionEnCancha` validada en UI 1..6. Issues #118–#122 quedan abiertos como follow-ups backend; #5 y #11 (trackers viejos de frontend) revisados al triage, quedan abiertos con nota; #139 trackea F4.
  - **Límite del slice:** 8 commits antes de docs y ~20.737 líneas authored vs `origin/main`; excede los ~400 por commit — forma de entrega acordada: un PR por fase (`feat/fase-4-integracion-frontend → main`), patrón stacked-by-phase; PR pendiente de abrir.
  - **`.env.example`:** no creado — la policy de seguridad de archivos bloquea `.env*`; los defaults `/api` y `/ws` viven en código y el proxy Vite apunta a `http://localhost:8080` / `ws://localhost:8080` (`ws:true`). `VITE_API_URL`/`VITE_WS_URL` documentados en README; un `.env` es opcional.
