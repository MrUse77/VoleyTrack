# Feature: Fase 2 — Estadísticas en vivo (RF-14)

**Status:** Fase 2 cerrada — F2-1..F2-4 commiteados y F2-5 documentación; 338 tests verdes.
**Branch:** `feat/gestion-plantel` (Fase 1 cerrada en `7b0964c`; `origin` al día).
**Fuentes:** `MVP.md` (Fase 2) · `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-14, RNF-01, RNF-02) · `frontend/src/fixtures/` (expectativas de UI) · `backend/TECHNICAL_DEBT.md` (#5 para H2).

## Specs

### S1 — RF-14: Estadísticas del partido en tiempo real

> El sistema voleyTrack debe permitir al usuario invitado visualizar las estadísticas del partido en tiempo real, mostrando la cantidad de puntos por categorías, diferenciadas por sets, así como también diferentes estadísticas de cada jugador (ATK, BLOQ, SAQ, ENF).

### S2 — RNF-01: Actualización en vivo por WebSocket

> El sistema debe actualizar la pizarra en vivo y las estadísticas (vía WebSockets) en un tiempo máximo de 1.5 segundos tras el registro de un evento, garantizando la experiencia en tiempo real

### S3 — RNF-02: Integridad transaccional del punto

> El sistema debe garantizar la integridad transaccional (ACID) al registrar un punto; si la actualización del marcador o la estadística del jugador falla, se debe revertir toda la operación (Rollback) para evitar desfasajes.

## Estado de partida (worktree actual, 2026-12-26)

- **Dominio:** `Evento` guarda `id, timestamp, jugador, tipoFundamento`, **no el equipo/lado**; `SetPartido.registrarPunto(lado, jugador, tipo)` conoce el `lado` pero no lo pasa al evento; `TipoFundamento` tiene 7 valores (`SAQUE`, `ATAQUE`, `BLOQUEO`, `DEFENSA`, `RECEPCION`, `ERROR_NO_FORZADO`, `ERROR_SAQUE`); `Estadistica` es un contador por jugador/set con los 7 incrementos, **sin uso ni métodos derivados** (`puntos`, eficacia, errores).
- **Persistencia:** tabla `eventos` (`id, set_id, jugador_id, tipo_fundamento, creado_en`) sin equipo; `EventoEntity/Mapper/RepositoryPort` mapean sólo esos campos; migraciones `V1`..`V3`; `schema.sql` de test y `backend/schema.sql` en paridad. `SetRepositoryPortImpl.toDomain` rehidrata eventos por set; `PartidoRepositoryPortImpl.buscarPorId` carga los sets ordenados.
- **Pizarra/WS:** `GestorPizarra` construye `PizarraEnVivoDTO` (equipos, sets, set actual, saque, estados y últimos 10 eventos) sin estadísticas; `NotificadorPizarraPortImpl` publica `CambioPizarraDTO` afterCommit; `PizarraBienvenida` reutiliza `PizarraEnVivoDTO`; `GET /api/partidos/{partidoId}/pizarra` existe.
- **Tests:** `PartidoTest`, `MarcadorTest`, `SetPartidoSustitucionTest`, `GestorPizarraTest`, `GestorPartidoTest`, `GestorPartidoTransactionalIntegrationTest`, `PartidoPersistenciaIntegrationTest`, `PizarraJsonTest`, `PizarraBienvenidaTest`, `NotificadorPizarraPortImplTest` y `PartidoFlujoHttpIntegrationTest`; **no hay `EstadisticaTest`** ni endpoint de estadísticas.
- **Frontend:** sobre fixtures; `LiveMatchPresentation.tsx` muestra por equipo contadores (Ataques/Bloqueos/Saques/Errores no forzados) y por jugador PTS/ATA%/BLQ/ACE; `design/html/voleytrack-live.html` muestra 6 filas por equipo y PTS/ATA/BLQ/ACE por jugador; `boundary.test.ts` prohíbe red/WS (integración en Fase 4).
- **Huecos:** sin atribución de evento al equipo, sin proyección/eficacias, sin endpoint de estadísticas y sin estadísticas en el snapshot WS.

## Decisiones confirmadas (2026-12-26, respuestas del usuario)

1. **Contadores:** se exponen las **4 categorías RF-14** como principales (`ATK=ATAQUE`, `BLOQ=BLOQUEO`, `SAQ=SAQUE`, `ENF=ERROR_NO_FORZADO+ERROR_SAQUE`) **+ desglose** de `RECEPCION`, `ERROR_NO_FORZADO` y `ERROR_SAQUE` separados. `DEFENSA` queda fuera de la proyección como deuda técnica #16 (no se expone `defensas`). `puntos` = `ATAQUE + BLOQUEO + SAQUE` (los errores no son puntos del jugador).
2. **Eficacia simple (MVP):** `ataquePorcentaje = puntos == 0 ? 0 : Math.round(ataques * 100f / puntos)`; no se registran intentos ni errores de ataque (los eventos son puntos/acciones registradas). `ENF` se cuenta; no hay eficacia por intento.
3. **Desglose:** totales del partido por equipo y por jugador, más desglose por **cada set jugado** (equipo y jugador), **incluido el set actual en curso**. Se incluyen sólo jugadores con al menos un evento en ese ámbito (no filas en cero del plantel completo).
4. **Transporte en vivo:** las estadísticas viajan **dentro de `PizarraEnVivoDTO`** (y por lo tanto en `CambioPizarraDTO`/snapshot inicial y en el push afterCommit de cada punto) y además se expone `GET /api/partidos/{partidoId}/estadisticas`.
5. **Proyección derivada al leer:** se calcula desde los eventos persistidos del `Partido` (misma fuente que el marcador); no se crea tabla `estadisticas` ni proyección materializada. Así el rollback del punto revierte eventos/marcador y las estadísticas quedan consistentes (RNF-02).
6. **Atribución de equipo:** `Evento` incorpora `Equipo equipo` (el equipo al que se acredita el punto, tomado de `lado.getEquipo()` en `SetPartido.registrarPunto`). Los totales por equipo agrupan por `evento.getEquipo().getId()`; los jugadores de ese equipo agrupan por `evento.jugador` dentro de los eventos acreditados a ese equipo. Se migra con `V4__evento_equipo.sql` (+ `schema.sql` de test y `backend/schema.sql`); la columna `equipo_id` queda nullable para filas históricas y los eventos sin equipo se ignoran en la proyección.
7. **Alcance:** sólo backend/API/WS en Fase 2; no se cablea frontend ni se agregan intentos al modelo de punto. `Estadistica` se completa con getters derivados y se reutiliza como acumulador por jugador/set; la proyección por equipo/set la arma `GestorPizarra` (Information Expert RF-13/RF-14).
8. **Defensa y `puntosJugados` (2026-12-26):** la estadística de defensas queda diferida como deuda técnica #16 (difícil de medir en tiempo real). Se quita `defensas` de `EstadisticaValoresDTO` y en su lugar se agrega `puntosJugados` como placeholder **0** en Fase 2 (todavía no se calcula). Cuando se implemente, contará por jugador los puntos jugados con los 6 en cancha: el jugador reemplazado por el líbero no cuenta mientras está afuera y el líbero sí cuenta.

## Contrato HTTP y de aplicación

### DTOs (`application/dto/out`)

```java
public record EstadisticaValoresDTO(
    int ataques, int bloqueos, int saques, int errores,
    int puntosJugados, int recepciones, int erroresNoForzados, int erroresSaque,
    int puntos, int ataquePorcentaje) {}

public record EstadisticaJugadorDTO(
    UUID jugadorId, String nombre, String apellido, EstadisticaValoresDTO valores) {}

public record EstadisticaEquipoDTO(
    UUID equipoId, String nombre, EstadisticaValoresDTO totales,
    List<EstadisticaJugadorDTO> jugadores) {}

public record EstadisticaSetDTO(
    int numeroSet, boolean esTieBreak, String estado,
    EstadisticaEquipoDTO equipoLocal, EstadisticaEquipoDTO equipoVisitante) {}

public record EstadisticasPartidoDTO(
    UUID partidoId, EstadisticaEquipoDTO equipoLocal,
    EstadisticaEquipoDTO equipoVisitante, List<EstadisticaSetDTO> sets) {}
```

- `errores = erroresNoForzados + erroresSaque`; `puntos = ataques + bloqueos + saques`; `ataquePorcentaje` según decisión 2 (entero 0..100); `puntosJugados` es placeholder `0` en Fase 2 (decisión 8; no se expone `defensas`, deuda #16).
- `equipoLocal`/`equipoVisitante` de `EstadisticasPartidoDTO`: totales del partido completo y jugadores con eventos acreditados al equipo en todo el partido.
- `sets`: todos los sets de `partido.getSets()` en orden (incluido el actual `EN_CURSO`/`PENDIENTE`, o lista vacía si no hay sets); cada `EstadisticaSetDTO` tiene `estado` como nombre del enum, y cada equipo sus totales/jugadores de ese set.
- `jugadores`: sólo jugadores con `>= 1` evento en ese ámbito, agrupados por equipo acreditado; sin orden garantizado (tests usan orden independiente o un único jugador). Un equipo sin eventos devuelve `totales` en cero y `jugadores: []`.

### Endpoints y puertos

- `GestorPizarraPort.obtenerEstadisticas(UUID partidoId) → EstadisticasPartidoDTO`; implementado en `GestorPizarra`; `partido` inexistente → `RecursoNoEncontradoException("Partido no encontrado: <id>")`.
- `PartidoController`: `GET /api/partidos/{partidoId}/estadisticas` → 200 `EstadisticasPartidoDTO` / 404.
- `PizarraEnVivoDTO` agrega `EstadisticasPartidoDTO estadisticas` al final; `GestorPizarra.obtenerPizarra` lo completa con `obtenerEstadisticas(partidoId)` (mismo cálculo); el snapshot WS y `GET /api/partidos/{id}/pizarra` lo incluyen.
- `Estadistica` agrega `getErrores()`, `getPuntos()`, `getAtaquePorcentaje()` con las fórmulas anteriores.

### Evento y persistencia

- `Evento` incorpora `Equipo equipo` (objeto de dominio, no UUID):
  - creación: `Evento(Jugador jugador, TipoFundamento tipoFundamento, Equipo equipo)` → `id=UUID.randomUUID()`, `timestamp=now`.
  - reconstrucción: `Evento(UUID id, LocalDateTime timestamp, Jugador jugador, TipoFundamento tipoFundamento, Equipo equipo)`.
  - getter `getEquipo()`.
- `SetPartido.registrarPunto(Lado lado, Jugador jugador, TipoFundamento tipo)` crea `new Evento(jugador, tipo, lado.getEquipo())`.
- `EventoEntity` + `EventoMapper` + `EventoRepositoryPortImpl` persisten/rehidratan `equipoId` (columna `equipo_id`); `EventoRepositoryPortImpl.buscarPorSet` resuelve el `Equipo` por ID (inyecta `EquipoRepositoryPort`) y llama `EventoMapper.toDomain(entity, jugador, equipo)`. Migración `V4__evento_equipo.sql`: `ALTER TABLE eventos ADD COLUMN equipo_id uuid REFERENCES equipos(id);`; `backend/src/test/resources/schema.sql` y `backend/schema.sql` con la columna.
- Tests existentes que construyen/afirman eventos se actualizan; `PartidoPersistenciaIntegrationTest` afirma que `equipoId` sobrevive el roundtrip.

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F2-1 | Modelo de evento con equipo + migración V4/schema | S1, S3 | `feat(eventos): registrar equipo en cada punto` — **hecho en `09c07a0`** |
| F2-2 | Dominio `Estadistica`: puntos, errores y ataque % + tests | S1 | `feat(estadisticas): calcular puntos y eficacia de ataque` — **hecho en `8292d7c`** |
| F2-3 | Proyección por partido/set/jugador + DTOs + endpoint GET | S1 | `feat(estadisticas): proyectar y exponer estadisticas del partido` — **hecho en `9c5e9a8`** |
| F2-4 | Estadísticas en pizarra/snapshot WS + RNF-01/02 + golden path | S1–S3 | `feat(pizarra): incluir estadisticas en el snapshot en vivo` — **hecho en `65bd5f3`** |
| F2-5 | Cierre: suite verde, docs RF-14/MVP/deuda y commits | — | `docs(fase-2): cerrar estadisticas en vivo` — **hecho** |

Regla general: un commit por tarea, tests junto con el código, `cd backend && ./gradlew cleanTest test` en verde antes de cada commit. El agente delega y verifica; los commits se registran en esta tabla.

### F2-1 — Evento con equipo y persistencia

- [x] Agregar `Equipo` a `Evento` (constructores y `getEquipo()`), pasarlo desde `SetPartido.registrarPunto` con `lado.getEquipo()`, mapear en `EventoMapper`/`EventoEntity` y persistir con `V4__evento_equipo.sql`, `schema.sql` de test y `backend/schema.sql`; `EventoRepositoryPortImpl` resuelve el `Equipo` por ID.
- [x] Actualizar tests existentes que construyen/afirman `Evento`; ampliar `PartidoPersistenciaIntegrationTest` para verificar `equipoId` en el roundtrip (`getEquipo().getId()`).
- [x] Tests en verde; suite completa verde — 323 tests verdes.

**Listo cuando:** cada evento registrado conserva el equipo acreditado en memoria y en H2/PostgreSQL.

### F2-2 — Dominio `Estadistica`

- [x] Agregar `getErrores()` (`erroresNoForzados + erroresSaque`), `getPuntos()` (`ataques + bloqueos + saques`) y `getAtaquePorcentaje()` (`puntos == 0 ? 0 : Math.round(ataques * 100f / puntos)`) a `Estadistica`.
- [x] Crear `EstadisticaTest`: incremento de los 6 tipos activos (DEFENSA diferida #16), puntos (excluye recepciones/errores), errores (suma ambos), ataque % redondeado y caso sin puntos.
- [x] Tests en verde; suite completa verde — 330 tests verdes.

**Listo cuando:** `EstadisticaTest` cubre las fórmulas y la suite sigue verde.

### F2-3 — Proyección y endpoint

- [x] Crear los 5 DTOs de salida (`EstadisticaValoresDTO`, `EstadisticaJugadorDTO`, `EstadisticaEquipoDTO`, `EstadisticaSetDTO`, `EstadisticasPartidoDTO`) con los campos del contrato (`EstadisticaValoresDTO` incluye `puntosJugados` en lugar de `defensas`; placeholder 0 en F2).
- [x] Implementar en `GestorPizarra` el cálculo de `EstadisticasPartidoDTO` según el contrato (totales partido por equipo/jugador; sets en orden incluido el actual; jugadores por set; sólo con eventos; `equipoId` nulo ignorado; `Estadistica` como acumulador por jugador/set) y `GestorPizarraPort.obtenerEstadisticas(UUID)`.
- [x] Endpoint `GET /api/partidos/{partidoId}/estadisticas` en `PartidoController` (200/404).
- [x] Tests: `GestorPizarraTest` (categorías/desglose, puntos/% ataque, por set incluido el actual, jugadores, equipo sin eventos, partido inexistente/404) y controller (200/404 JSON) — 337 tests verdes (incluye `EstadisticaTest` actualizado por #16 y `puntosJugados` en 0).
- [x] Tests en verde; suite completa verde.

**Listo cuando:** el endpoint devuelve el DTO completo coherente con eventos y marcador.

### F2-4 — Pizarra en vivo, WS y consistencia

- [x] Agregar `estadisticas` a `PizarraEnVivoDTO` (último componente) y completarlo en `GestorPizarra.obtenerPizarra` reutilizando la proyección privada de un `Partido` (sin doble llamada a la base); actualizar todas las construcciones existentes y `PizarraJson`/`NotificadorPizarraPortImpl` tests; verificar que el JSON WS incluye `estadisticas` y que el snapshot inicial las trae.
- [x] Extender `PartidoFlujoHttpIntegrationTest` para verificar `GET /api/partidos/{id}/estadisticas` y `GET /api/partidos/{id}/pizarra` después de un punto (local `ataques=1`, `puntos=1`, `ataquePorcentaje=100`).
- [x] RNF-02: extender `GestorPartidoTransactionalIntegrationTest` para afirmar que tras el rollback de un punto fallido las estadísticas proyectadas siguen en cero (sin eventos persistidos).
- [x] Tests en verde; suite completa verde — 338 tests verdes.

**Listo cuando:** pizarra/snapshot inicial/push afterCommit incluyen estadísticas y el fallo de persistencia no deja estadísticas parciales.

### F2-5 — Cierre de fase

- [x] `cd backend && ./gradlew cleanTest test` completo en verde (338 tests); `git status` sin archivos ajenos (`.openidea/` ignorado).
- [x] Commits por tarea con hashes registrados en la tabla de Tasks (F2-1..F2-4) y cierre F2-5.
- [x] Actualizar `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-14 Implementado backend; preservar formato de tabla), `MVP.md` (Fase 2 tildada con commits), `odd/tasks/fase-2-estadisticas.md` (checks + Log), `backend/TECHNICAL_DEBT.md` (#16 defensa diferida) y rama `docs/limpieza-documentacion` (estado RF-14/endpoints/tests).
- [x] Verificar golden path HTTP de estadísticas: `PartidoFlujoHttpIntegrationTest` valida `GET /estadisticas` y `GET /pizarra` tras un punto (local `ataques=1`, `puntos=1`, `ataquePorcentaje=100`).

**Listo cuando:** Fase 2 cerrada, RF-14 marcado Implementado (backend), suite verde y docs al día.

## Log

- L1 — 2026-12-26 — «Pushea y despues empezamos con F2» → Fase 1 pusheada; inicio de Fase 2.
- L2 — 2026-12-26 — «Dale, hace lo mismo que en F1 y F0» → aplicar el mismo proceso de F0/F1 (specs/contrato/tasks/tests/commits/check por F2-X).
- L3 — 2026-12-26 — Decisiones confirmadas por el usuario: contadores 4 RF-14 + desglose 7; eficacia simple (PTS=ATK+BLOQ+SAQ, % ataque = ATK/PTS redondeado, sin intentos); desglose partido + por set y jugador incluyendo set actual; estadísticas dentro de `PizarraEnVivoDTO`/WS + `GET /api/partidos/{id}/estadisticas`.
- L4 — 2026-12-26 — Tests RED escritos (solo `backend/src/test`): `EstadisticaTest` (7 tests), `GestorPizarraTest` (+6), `PartidoControllerTest` (stats endpoint 200/404 + pizarra con estadísticas), `PartidoTest` (+1 equipo del evento), `PartidoPersistenciaIntegrationTest` (equipoId roundtrip), `PartidoFlujoHttpIntegrationTest` (stats y pizarra por HTTP), `GestorPartidoTransactionalIntegrationTest` (stats en cero tras rollback); actualizados `PizarraEnVivoDTO` en tests WS/gestor. `./gradlew compileTestJava`: RED esperado por DTOs/métodos/`getEquipoId`/`PizarraEnVivoDTO` aún inexistentes en producción.
- L5 — 2026-12-26 — Ajuste F2-1 tras implementación del dominio: `Evento` enlaza `Equipo equipo` (`getEquipo()`), no `UUID equipoId`; tests F2-1 actualizados a `getEquipo()`/`getEquipo().getId()`. Pendiente de producción: `EventoRepositoryPortImpl` debe resolver `Equipo` por ID (hoy no compila `EventoMapper.toDomain(..., Equipo)`), y falta crear `V4__evento_equipo.sql` + columna `equipo_id` en `schema.sql`/`backend/schema.sql`.
- L6 — 2026-12-26 — F2-1 cerrado: `Evento.equipo` enlazado a `Equipo`, `EventoRepositoryPortImpl` resuelve el equipo por ID, migración `V4__evento_equipo.sql` + `equipo_id` en schemas; tests F2-1 actualizados; 323 tests verdes.
- L7 — 2026-12-26 — F2-2 cerrado: `Estadistica` con `getPuntos()`, `getErrores()` y `getAtaquePorcentaje()`; `EstadisticaTest` (7 tests); 330 tests verdes.
- L8 — 2026-12-26 — Ajuste de alcance pedido por el usuario: defensa diferida como deuda técnica #16; `EstadisticaValoresDTO` reemplaza `defensas` por `puntosJugados` (placeholder 0 en F2; futuro conteo de puntos jugados con los 6 en cancha y libero); tests F2-3 actualizados (`GestorPizarraTest`, `PartidoControllerTest`) y `TECHNICAL_DEBT.md` #16.
- L9 — 2026-12-27 — F2-3 cerrado: DTOs de estadísticas con nombres/orden del contrato (`EstadisticaValoresDTO` con `puntosJugados` en 0), proyección en `GestorPizarra` (`obtenerEstadisticas`, mapas equipo→jugador→Estadistica, totales por equipo con % calculado sobre el total), endpoint `GET /api/partidos/{id}/estadisticas`, `Partido.getLocal()/getVisitante()`; `Estadistica` sin `defensas` y sin contar `puntosJugados` por evento; 337 tests verdes.
- L10 — 2026-12-27 — F2-4 cerrado: `PizarraEnVivoDTO` incluye `estadisticas` (10º componente); `GestorPizarra.obtenerPizarra` reutiliza la proyección privada de `Partido` sin doble consulta a la base; tests WS/JSON/golden path HTTP/RNF-02 y `Estadistica`/`GestorPizarra` verdes; 338 tests verdes.
- L11 — 2026-12-27 — F2-5 cerrado: Fase 2 cerrada con F2-1..F2-4 commiteados y docs actualizadas (`VoleyTrack.md` RF-14 Implementado, `MVP.md` Fase 2 tildada, `TECHNICAL_DEBT.md` #16, feature doc y rama `docs/limpieza-documentacion`); 338 tests verdes.
