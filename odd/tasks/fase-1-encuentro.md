# Feature: Fase 1 — Encuentro y registro en vivo (RF-6, RF-7, RF-11)

**Status:** Fase 1 cerrada — F1-1..F1-7 commiteados y F1-8 documentado; 322 tests verdes.
**Branch:** `feat/gestion-plantel` (desde `main`; Fase 0 commiteada en `d8b7a6d`). `docs/limpieza-documentacion` publicada aparte.
**Fuentes:** `MVP.md` (Fase 1) · `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-6, RF-7, RF-11, RN-05, RN-06) · `backend/TECHNICAL_DEBT.md` (#3, #8, #9, #10, #11).

## Specs

### S1 — RF-6: Alta de partido

> El sistema voleyTrack debe permitir al usuario administrador crear un partido seleccionando un “Equipo Local” y un “Equipo Visitante” de la base de datos, ademas de establecer la fecha y hora

### S2 — RF-7: Listado de partidos

> El sistema voleyTrack debe permitir al planillero elegir el partido a disputarse en el momento

### S3 — RF-11: Sustituciones por set

> - **Actor:** Planillero.
> - **Datos de entrada:** Jugador que sale (en cancha) y Jugador que entra (en banca).
> - **Escenario Normal (Sustitución Regular):** El sistema *voleyTrack* permite registrar el cambio. El sistema actualiza el estado de los jugadores (quién está en cancha y quién en banca) y **descuenta uno (1) a la cantidad de cambios restantes del equipo en ese set**.
> - **Flujos Alternativos:**
>   - **Alternativa A (Reemplazo de Líbero):** Si el jugador que entra o sale tiene el rol de "Líbero", el sistema registra el movimiento en la cancha, pero **no descuenta** nada del contador de cambios regulares del equipo.
>   - **Alternativa B (Límite Alcanzado):** Si el equipo ya agotó sus 6 cambios reglamentarios en el set actual y el cambio no involucra a un líbero, el sistema **bloquea la acción** y muestra un mensaje de error indicando que no hay cambios disponibles.

### S4 — RN-05: Seis cambios regulares por set

> Cada equipo tiene derecho a un máximo de seis (6) sustituciones regulares por set.

### S5 — RN-06: Reemplazos de líbero

> Los reemplazos que involucran al jugador con el rol de "Líbero" son ilimitados y no se contabilizan dentro del límite establecido en la RN-05.

## Estado de partida (worktree actual, 2026-12-23)

- **Dominio:** `Partido(UUID id, LocalDateTime fechaHora, Equipo local, Equipo visitante, CantSets cantSets)` conserva `fechaHora` y arranca en `PROGRAMADO`; `iniciarSet()` sólo valida la cantidad máxima de sets y **no mira el estado del partido** (deuda #11); `SetPartido.realizarSustitucion(equipo, jugadorEntra, jugadorSale, tipo)` exige set `EN_CURSO` y aplica RN-05/RN-06 vía `Cambios` (`MAX_CAMBIOS = 6`, `"No quedan cambios disponibles"`, líbero no consume); `Sustitucion` tiene constructor de reconstrucción con id/timestamp.
- **Persistencia:** `PartidoRepositoryPortImpl.buscarPorId` pasa `null` como equipo al `PartidoMapper.toDomain` si `equipoRepo.buscarPorId` viene vacío (deuda #3, sin guardas); `SetSpringDataRepository.findByPartidoId` devuelve los sets sin `ORDER BY` (deuda #8); `SetRepositoryPortImpl.toDomain` rehidrata sets/eventos/sustituciones/alineaciones; `SustitucionRepositoryPort.guardar`/`buscarPorSet` existen sin test de ida y vuelta (deuda #9); `GestorPartidoTransactionalIntegrationTest` cubre rollback sólo de `confirmarPunto` (deuda #10).
- **Application/DTOs:** `PartidoDTO(UUID equipoA, UUID equipoB, LocalDateTime fechaHora)` sin uso; `EditarPartidoDTO` y `SustitucionDTO` sin uso; `GestorPartido` cubre inicio/set/alineación/saque/anotación, pero no crear/listar/obtener partido ni registrar sustituciones; `SustitucionRepositoryPort` está inyectado y sin usar. Faltan `CrearPartidoDTO`, `RegistrarSustitucionDTO`, `SustitucionRegistradaDTO` y los 4 métodos nuevos en `GestorPartidoPort`.
- **Web:** `PartidoController` (4 endpoints), `PreparacionPartidoController` (4) y `SetController` (1); `ApiExceptionHandler` ya traduce 404/409/400. Faltan `POST/GET /api/partidos`, `GET /api/partidos/{partidoId}` y `POST /api/partidos/{partidoId}/sets/{setId}/sustituciones`.
- **Tests:** baseline Fase 0 = 275 tests verdes. Fase 1 escrita en RED (sólo `backend/src/test`): `PartidoControllerTest` (+11), `PreparacionPartidoControllerTest` (+7), `GestorPartidoPortContractTest` (4 firmas nuevas), `GestorPartidoTest` (+19), `PartidoTest` (+2), `PartidoMapperTest` (nuevo, 3), `PartidoPersistenciaIntegrationTest` (+2) y `GestorPartidoTransactionalIntegrationTest` (+1 con `@MockitoSpyBean`). `./gradlew compileTestJava` falla con 71 errores por los DTOs/métodos nuevos aún inexistentes (RED esperado).
- **Huecos:** RF-6, RF-7 y RF-11 sin implementar; deudas #3, #8 y #11 sin corregir; #9 y #10 sin cobertura.

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F1-1 | RF-6: alta de partido (`POST /api/partidos`) | S1 | `feat(partido): crear partido` — **hecho en `15dbe26`** |
| F1-2 | RF-7: listado y detalle (`GET /api/partidos`, `GET /api/partidos/{partidoId}`) | S2 | `feat(partido): listar y obtener partidos` — **hecho en `9828d19`** (⌦ docs `a76c9bf`) |
| F1-3 | RF-11: sustituciones por set (RN-05/RN-06) | S3–S5 | `feat(partido): registrar sustituciones por set` — **hecho en `216fd3f`** |
| F1-4 | Deuda #8: orden de sets al recargar | — | `fix(persistencia): ordenar sets por num_set` — **hecho en `38adb8d`** |
| F1-5 | Deuda #3: guardas en `PartidoMapper.toDomain` | — | `fix(persistencia): guardar equipos faltantes en PartidoMapper` — **hecho en `bc759fc`** |
| F1-6 | Deuda #11: `iniciarSet()` en partido finalizado | — | `fix(dominio): rechazar sets en partido finalizado` — **hecho en `ca52797`** |
| F1-7 | Deuda #9/#10: roundtrip de `Sustitucion` y rollback de `confirmarInicioPartido` | — | `test(persistencia): cubrir sustituciones y rollback de inicio` — **hecho en `46abf43`** |
| F1-8 | Cierre: suite verde, deuda y estado actualizados | — | `docs(fase-1): cerrar encuentro y registro en vivo` — **hecho** |

Regla general: un commit por tarea, tests junto con el código, y `cd backend && ./gradlew cleanTest test` en verde antes de cada commit. Si una tarea crece, partir el commit (código+tests de una operación es una unidad). El agente escribe tests y documentación; el código de producción lo escribe el usuario (L2).

### F1-1 — RF-6: alta de partido

- [x] `CrearPartidoDTO(UUID equipoLocalId, UUID equipoVisitanteId, LocalDateTime fechaHora, Integer cantSets)` con `@NotNull` en los tres campos obligatorios; `cantSets` es opcional (`null` → default `5`).
- [x] Redefinir `PartidoDTO(UUID id, UUID equipoLocalId, String equipoLocalNombre, UUID equipoVisitanteId, String equipoVisitanteNombre, LocalDateTime fechaHora, String estado)` (reemplaza el record sin uso actual; `estado` es el nombre del enum).
- [x] `GestorPartidoPort.crearPartido(CrearPartidoDTO)` y `GestorPartido` `@Transactional`: buscar local/visitante (404 `"Equipo no encontrado: <id>"`); 409 `"El equipo local y el equipo visitante no pueden ser el mismo"`; 409 `"El equipo está inactivo"` si alguno está dado de baja; crear `Partido` con la fecha recibida y estado inicial `PROGRAMADO` (UUID generado por el dominio); persistir vía `PartidoRepositoryPort.guardar` y devolver `PartidoDTO`.
- [x] `POST /api/partidos` en `PartidoController` con `@Valid`: 201 + `Location: /api/partidos/{id}` + `PartidoDTO`; 400/404/409 vía `ApiExceptionHandler`.
- [x] Tests: controller (201 + Location + captor del DTO, 400 por cada campo faltante, 404, 409) y gestor (éxito con `Partido` guardado, local/visitante inexistente, mismo equipo, equipo inactivo) — 286 tests verdes.

**Listo cuando:** `POST /api/partidos` crea el partido `PROGRAMADO` por HTTP y los tests de F1-1 pasan.

### F1-2 — RF-7: listado y detalle

- [x] `GestorPartidoPort.listarPartidos(String estado, LocalDate fecha)` y `obtenerPartido(UUID)` + implementación en `GestorPartido`.
- [x] `listarPartidos`: validar `estado` antes de buscar (`EstadoPartido`) → `IllegalArgumentException("Estado de partido inválido: <valor>")` (400); traer `PartidoRepositoryPort.buscarTodos()`; filtrar por estado y/o `fechaHora.toLocalDate().equals(fecha)` (combinables); mapear a `PartidoDTO`.
- [x] `obtenerPartido`: buscar por id, 404 `"Partido no encontrado: <id>"`, mapear a `PartidoDTO`.
- [x] Endpoints en `PartidoController`: `GET /api/partidos` con parámetros opcionales `estado` y `fecha` (`yyyy-MM-dd`, `@DateTimeFormat(iso = DateTimeFormat.ISO.DATE)`); `GET /api/partidos/{partidoId}` → 200/404. Lista vacía → 200 `[]`; sin orden exigido.
- [x] Tests: controller (sin filtros, con filtros, estado inválido → 400, detalle 200/404) y gestor (sin filtros, por estado, por fecha, combinados, estado inválido, 404) — 298 tests verdes.

**Listo cuando:** el listado filtrado y el detalle responden por API con tests en verde.

### F1-3 — RF-11: sustituciones por set

- [x] `RegistrarSustitucionDTO(UUID equipoId, UUID jugadorSaleId, UUID jugadorEntraId)` con `@NotNull` y mensajes `"El equipo es obligatorio"`, `"El jugador que sale es obligatorio"`, `"El jugador que entra es obligatorio"`; `SustitucionRegistradaDTO(UUID id, UUID equipoId, UUID jugadorSaleId, UUID jugadorEntraId, String tipo, int cambiosRestantes)`.
- [x] `GestorPartidoPort.registrarSustitucion(UUID partidoId, UUID setId, RegistrarSustitucionDTO)` y `GestorPartido` `@Transactional`: cargar partido y set (404 con los mensajes existentes de `buscarPartido`/`buscarSet` y verificar que el set pertenece al partido); resolver el equipo en los lados del partido; validar que `jugadorSaleId` y `jugadorEntraId` estén en el plantel activo del equipo (`Equipo.getMiembrosActivos()`) → 409 `"El jugador no pertenece al equipo: <jugadorId>"`; determinar `TipoSustitucion.LIBERO` si alguno de los dos ocupa `Posicion.LIBERO` en ese plantel, si no `REGULAR`.
- [x] Llamar `SetPartido.realizarSustitucion(equipo, jugadorEntra, jugadorSale, tipo)` dentro de try/catch de `IllegalStateException` → `ReglaDeNegocioException` preservando `"No se puede realizar sustitución: el set no está en curso"` y `"No quedan cambios disponibles"`; persistir fuera del try `SetRepositoryPort.guardar(set, partidoId)` y `SustitucionRepositoryPort.guardar(sustitucion, setId)`; devolver `SustitucionRegistradaDTO` con `tipo.name()` y `cambiosRestantes` (vía `SetPartido.cambiosRestantes(equipo)`: regular 6→5, líbero queda en 6).
- [x] Endpoint `POST /api/partidos/{partidoId}/sets/{setId}/sustituciones` en `PreparacionPartidoController` con `@Valid` → 201 `SustitucionRegistradaDTO`; 400/404/409 vía handler.
- [x] Tests: controller (201, 400 por cada campo faltante, 409 límite, 409 set no `EN_CURSO`) y gestor (regular, líbero sale/entra, RN-05 con 6 consumidos, set `PENDIENTE`, jugador fuera del plantel, partido inexistente) — 311 tests verdes.

**Listo cuando:** se registra una sustitución por API respetando RN-05/RN-06 (6 cambios por set, líbero no descuenta) y los tests de F1-3 pasan.

### F1-4 — Deuda #8: orden de sets al recargar

- [x] `SetSpringDataRepository.findByPartidoIdOrderByNumSetAsc` devuelve los sets ordenados por `num_set ASC` (derived query; se descartó el `@Query` SQL inválido), sin cambiar el contrato de `SetRepositoryPort`.
- [x] `SetRepositoryPortImpl.buscarPorPartido` y `PartidoRepositoryPortImpl.buscarPorId` rehidratan los sets en orden; `Partido.getSetActual()` toma el número más alto.
- [x] Test de integración: persiste sets 3, 1 y 2, verifica `buscarPorPartido(partidoId)` → `[1, 2, 3]` y `getSetActual().getNumeroSet() == 3` — 312 tests verdes.

**Listo cuando:** el test de recarga con 3 sets pasa sin tocar sus aserciones.

### F1-5 — Deuda #3: guardas en `PartidoMapper.toDomain`

- [x] `PartidoMapper.toDomain(entity, local, visitante)` lanza `IllegalStateException` con mensaje `"No se encontró el equipo local del partido: <equipoLocalId>"` si `local == null`, y `"No se encontró el equipo visitante del partido: <equipoVisitanteId>"` si `visitante == null`; nunca deja un `Partido` con equipos nulos.
- [x] Tests unitarios en `PartidoMapperTest`: local nulo, visitante nulo y mapeo positivo — 315 tests verdes.

**Listo cuando:** `PartidoMapperTest` pasa y el fallo deja de ser un NPE diferido al anotar.

### F1-6 — Deuda #11: no crear set en partido finalizado

- [x] `Partido.iniciarSet()` rechaza el pedido si el partido está `FINALIZADO` o si algún lado ya alcanzó `setsParaGanar()` → `IllegalStateException("El partido ya está finalizado")`, antes de crear el set; se mantiene el control de máximo de sets (`"Ya se alcanzó el máximo de sets"`).
- [x] `GestorPartido.crearSet` traduce `IllegalStateException` a `ReglaDeNegocioException` con el mismo mensaje (ya estaba); `POST /api/partidos/{partidoId}/sets` responde 409.
- [x] Tests: `PartidoTest` (partido `FINALIZADO`, lado que ya alcanzó los sets para ganar con estado forzado, y máximo de sets) y `PreparacionPartidoControllerTest` (409 HTTP con `"El partido ya está finalizado"`) — 319 tests verdes.

**Listo cuando:** ambos tests pasan y un partido terminado no acepta sets nuevos.

### F1-7 — Deuda #9/#10: roundtrip y rollback

- [x] Deuda #9: test de integración guarda set + `Sustitucion` (`REGULAR`, contador 5), recarga por `SetRepositoryPort.buscarPorId(setId)` y afirma que `getSustituciones()` contiene una entrada equivalente (id, equipo, jugadores, tipo y timestamp truncado a millis).
- [x] Deuda #10: `confirmarInicioPartidoRollsBackAllStateWhenSetPersistenceFails` usa `@MockitoSpyBean` sobre `SetRepositoryPort`, hace fallar el guardado del set después de guardar el partido y recarga de la base real verificando que el partido sigue `PROGRAMADO` y el set `PENDIENTE` — 321 tests verdes.

**Listo cuando:** ambos tests de integración pasan contra la base real.

### F1-8 — Cierre de fase

- [x] Correr `cd backend && ./gradlew cleanTest test` y dejar la suite completa verde (322 tests); verificar que `git status` no muestre archivos ajenos a la fase.
- [x] Commits por tarea con hashes registrados en la tabla de Tasks (F1-1..F1-7) y commit de cierre F1-8.
- [x] Actualizar `backend/TECHNICAL_DEBT.md` (#3, #8, #9, #10 y #11 resueltos; resumen de severidad y checklist), `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (estado RF-6, RF-7, RF-11), `MVP.md` (Fase 1 tildada) y la rama `docs/limpieza-documentacion`.
- [x] Verificar el golden path de backend por HTTP: crear partido → iniciar → anotar → sustituir (`PartidoFlujoHttpIntegrationTest`).

**Listo cuando:** Fase 1 cerrada con suite verde, tareas commiteadas y documentación al día.

## Contrato HTTP propuesto

| Método | Path | Body | Respuestas |
|---|---|---|---|
| POST | `/api/partidos` | `CrearPartidoDTO(equipoLocalId, equipoVisitanteId, fechaHora, cantSets?)` | 201 + `Location: /api/partidos/{id}` + `PartidoDTO` / 400 / 404 / 409 |
| GET | `/api/partidos` (`?estado=&fecha=`) | — | 200 `PartidoDTO[]` / 400 |
| GET | `/api/partidos/{partidoId}` | — | 200 `PartidoDTO` / 404 |
| POST | `/api/partidos/{partidoId}/sets` (existente, deuda #11) | — | 201 `InicioSetDTO` / 404 / 409 `"El partido ya está finalizado"` |
| POST | `/api/partidos/{partidoId}/sets/{setId}/sustituciones` | `RegistrarSustitucionDTO(equipoId, jugadorSaleId, jugadorEntraId)` | 201 `SustitucionRegistradaDTO` / 400 / 404 / 409 |

`PartidoDTO`: `id`, `equipoLocalId`, `equipoLocalNombre`, `equipoVisitanteId`, `equipoVisitanteNombre`, `fechaHora`, `estado` (`PROGRAMADO`/`EN_CURSO`/`FINALIZADO`).

`SustitucionRegistradaDTO`: `id`, `equipoId`, `jugadorSaleId`, `jugadorEntraId`, `tipo` (`REGULAR`/`LIBERO`), `cambiosRestantes`.

Errores con el contrato existente `ApiError(status, error, mensaje)`: 404 `RecursoNoEncontradoException`, 409 `ReglaDeNegocioException`, 400 `MethodArgumentNotValidException` / `IllegalArgumentException`.

## Decisiones a confirmar (propuestas)

1. **`PartidoDTO` (fijado por tests):** reemplaza el record sin uso `(equipoA, equipoB, fechaHora)` por los 7 campos con ids, nombres y estado.
2. **Alta de partido (fijado por tests):** 404 `"Equipo no encontrado: <id>"`; 409 `"El equipo local y el equipo visitante no pueden ser el mismo"`; 409 `"El equipo está inactivo"`; el estado inicial es `PROGRAMADO`. `cantSets` es opcional (`Integer`, default `5`; el dominio sólo acepta `3` o `5`).
3. **Listado (fijado por tests):** filtros opcionales `estado` (nombre del enum) y `fecha` ISO `yyyy-MM-dd`; estado inválido → 400 `"Estado de partido inválido: <valor>"`; sin filtros devuelve todos; no se exige orden.
4. **Sustituciones (fijado por tests):** el request no lleva `tipo`; el gestor lo infiere del plantel activo (`Posicion.LIBERO` en el que sale o en el que entra). Respuesta 201 sin `Location` (no hay GET de sustitución).
5. **Persistencia de sustitución (fijado por tests):** `@Transactional`; guardar el set (contador de cambios) y la `Sustitucion`; `cambiosRestantes` refleja el `Cambios` del equipo en ese set (6 inicial, 5 tras una regular, 6 tras líbero).
6. **Mensajes de error (fijados por tests):** los listados en el contrato y en las tareas; cualquier cambio de redacción obliga a ajustar los tests.
7. **Alcance de deudas:** #8/#3/#11 incluyen cambios de producción; #9/#10 son cobertura de tests (sólo corregir producción si destapan un defecto); no hay cambios de schema ni migraciones nuevas.
8. **Rama:** se sigue trabajando en `feat/gestion-plantel` con los cambios de Fase 1 sin commitear hasta que el usuario pida commits o una rama nueva.

## Log

- L1 — 2026-12-23 — «Emepcemos con la fase 1» → iniciar Fase 1 del MVP.
- L2 — 2026-12-23 — «Acordate, codeo yo, vos a lo sumo codeas los tests» → el agente escribe tests RED y documentación; el usuario escribe la producción.
- L3 — 2026-12-23 — Contrato de DTOs/endpoints/errores fijado en este documento antes de escribir los tests; mapa del backend relevado con `gentle-ai-explore` (no se tocó producción).
- L4 — 2026-12-23 — Tests RED escritos (solo `backend/src/test`): `PartidoControllerTest` (+11), `PreparacionPartidoControllerTest` (+7), `GestorPartidoPortContractTest` (4 firmas nuevas), `GestorPartidoTest` (+19), `PartidoTest` (+2), `PartidoMapperTest` (nuevo, 3), `PartidoPersistenciaIntegrationTest` (+2) y `GestorPartidoTransactionalIntegrationTest` (+1 con `@MockitoSpyBean`). `./gradlew compileTestJava`: falla con 71 errores por los DTOs/métodos nuevos aún inexistentes en producción (RED esperado). Producción sin cambios; falta la implementación del usuario (L2).
- L5 — 2026-12-23 — «Podes usar la misma estructura de la fase 0 en la fase 1 de las tareas_» → feature doc reorganizado con la estructura de `odd/tasks/fase-0-plantel.md` (Specs por RF/RN, Estado de partida, Tasks + secciones por tarea, Contrato HTTP propuesto, Decisiones a confirmar y Log); las deudas #3/#8/#9/#10/#11 pasan a tareas y estado de partida; sin cambios en tests ni producción.
- L6 — 2026-12-24 — F1-1 cerrado: `POST /api/partidos` (201 + `Location`, `PROGRAMADO`, `cantSets` opcional default 5), UUID generado en `Partido`, rename `GestorPartidoImpl` → `GestorPartido`, decoradores de Bean Validation en DTOs activos (`ConfirmacionPuntoDTO`, `JugadorEnPosicion`, requests de `PreparacionPartidoController`) y `@Valid` en sus controllers; 286 tests verdes.
- L7 — 2026-12-25 — F1-2 cerrado: `GET /api/partidos` con filtros opcionales `estado`/`fecha` (validación del estado antes de tocar el repo, estado inválido → 400), `GET /api/partidos/{partidoId}` (200/404; `@PathVariable` corregido), overload `aDTO(Partido)`; 298 tests verdes.
- L8 — 2026-12-26 — F1-3 cerrado: `POST /api/partidos/{partidoId}/sets/{setId}/sustituciones` (201) en `PreparacionPartidoController`; `tipo` inferido del plantel activo (`LIBERO` no descuenta, `REGULAR` 6→5), persistencia de set y sustitución, `SustitucionRegistradaDTO` con `cambiosRestantes`; 311 tests verdes.
- L9 — 2026-12-26 — F1-4 cerrado: `findByPartidoIdOrderByNumSetAsc`, `SetRepositoryPortImpl.buscarPorPartido` ordenado; test de recarga con sets persistidos 3,1,2 → `[1,2,3]` y `getSetActual().getNumeroSet()==3`; 312 tests verdes.
- L10 — 2026-12-26 — F1-5 cerrado: guardas de nulo en `PartidoMapper.toDomain` con `IllegalStateException` y ids; `PartidoMapperTest` (3 tests); 315 tests verdes.
- L11 — 2026-12-26 — F1-6 cerrado: `Partido.iniciarSet()` rechaza partido `FINALIZADO` o lado con `setsParaGanar` alcanzado (`"El partido ya está finalizado"`) antes del máximo de sets; `contarSetsGanados` reutilizado por `verificarFinPartido`; tests dominio + 409 HTTP; 319 tests verdes.
- L12 — 2026-12-26 — F1-7 cerrado: tests de integración de roundtrip de `Sustitucion` (id/equipo/jugadores/tipo/timestamp y contador 5) y rollback de `confirmarInicioPartido` con `@MockitoSpyBean` sobre `SetRepositoryPort` (partido `PROGRAMADO`, set `PENDIENTE`); 321 tests verdes.
- L13 — 2026-12-26 — F1-8 cerrado: `PartidoFlujoHttpIntegrationTest` verifica por HTTP crear partido → crear set → iniciar → anotar → sustituir (322 tests verdes); `TECHNICAL_DEBT.md` marca #3/#8/#9/#10/#11 resueltos, `VoleyTrack.md` actualiza RF-6/RF-7/RF-11 y `MVP.md` tilda Fase 1; `docs/limpieza-documentacion` sincronizada.
