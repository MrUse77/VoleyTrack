# Backend — Deuda Técnica Verificada

> Relevado en julio de 2026 a partir del estado del worktree.
> Lista **sólo** limitaciones vigentes, verificadas contra el código fuente. Los defectos ya corregidos (reconstrucción de persistencia, cableado de `@Transactional`) se omiten.
> Los ítems marcados **Diferido** son hallazgos de revisión sin resolver: el autor eligió explícitamente documentarlos en lugar de arreglarlos por ahora.
>
> **Actualizado el 2026-10-10**: se revisó el estado de cada ítem contra la rama `feat/api` y se agregaron los hallazgos 11 y 12.
> **Actualizado el 2026-12-23**: #2 y #12 quedaron resueltos con la Fase 0 (CRUD de plantel); #1 actualizado al estado actual.
> **Actualizado el 2026-12-26**: #3, #8, #9, #10 y #11 quedaron resueltos con la Fase 1 (encuentro, sustituciones y cobertura de persistencia).
> **Actualizado el 2026-12-26 (Fase 2)**: #16 registrada como diferida (medición de defensas en tiempo real; no se expone `defensas` en la proyección RF-14).
> **Actualizado el 2026-12-27 (Fase 3)**: #5 anotado — la tabla `usuarios` entró al schema de test con las columnas de `V5__auth_usuarios.sql`; RF-16/RF-19 (mails) quedan fuera del MVP (`GestorEmail` vacío, sin deuda nueva).
> **Actualizado el 2026-12-28 (Fase 4)**: #5 re-evidenciado — el golden path contra PostgreSQL real expuso drift de `V3` (`jugadores.posicion NOT NULL` y sin `miembro_plantel.posicion`); reconciliado con `V6__reconciliar_plantel.sql` (`38de351`). El gap de fidelidad Flyway-vs-H2 sigue abierto: el schema de test a mano ya tenía el modelo correcto y ocultó el desvío. Sin claims de resolución que no correspondan.
> **Actualizado el 2026-12-28 (Fase 5)**: #4, #5, #6 y #7 quedaron resueltos — Actuator/health (`187c4a4`), Testcontainers PostgreSQL real con Flyway V1..V6 (`a9014a0`), Dockerfile+compose (`1ca6170`) y CI GitHub Actions (`45b011e`); docs sincronizadas (F3/F4/F5). Queda abierta sólo #16 (diferida).

## Camino rápido

1. Mirá la columna **Categoría** para saber qué te importa según la tarea.
2. Leé el **Impacto** para medir la gravedad.
3. Usá la **Recomendación** como punto de partida del arreglo.

## Limitaciones

| # | Categoría | Qué | Impacto | Recomendación |
|---|-----------|-----|---------|----------------|
| 1 | Capa web | **Resuelto.** No había controladores REST — `adapter/in/web/` sólo tenía `package-info.java`. Hoy hay 5 controladores REST (Equipo, Jugador, Partido, PreparacionPartido, Set) con endpoints de CRUD de plantel y de partido. | Ya no aplica. | — |
| 2 | Identidad de dominio | **Resuelto.** `Equipo` y `Jugador` tienen `equals`/`hashCode` por `UUID id`, con tests (`EquipoTest`, `JugadorTest`). | Ya no aplica. | — |
| 3 | Reconstrucción | **Resuelto.** `PartidoMapper.toDomain` lanza `IllegalStateException` con el ID del equipo faltante (`No se encontró el equipo local/visitante del partido: <id>`) antes de construir el `Partido`; test `PartidoMapperTest`. | Ya no aplica. | — |
| 4 | Observabilidad | **Resuelto (2026-12-28, Fase 5).** `spring-boot-starter-actuator` con sólo `health` expuesto, `show-details=never`; `GET /actuator/health` público devuelve `200 {"status":"UP"}` y los demás endpoints actuator quedan protegidos (401). Tests `ActuatorHealthIntegrationTest` (4). El compose hace healthcheck de la app con `wget` a `/actuator/health` (`187c4a4`). | Ya no aplica. | — |
| 5 | Fidelidad de la base de test | **Resuelto (2026-12-28, Fase 5).** `PostgresFlywayIntegrationTest` corre contra PostgreSQL real con Testcontainers (`postgres:16-alpine`, Testcontainers 2.0.5 del BOM Boot 4.1; `@Testcontainers(disabledWithoutDocker=true)`): aplica Flyway V1..V6 de verdad, verifica `flyway_schema_history` 1..6 exitosas, invariantes de esquema (V3/V5/V6: `miembro_plantel.posicion` NOT NULL, sin `jugadores.posicion`, columnas de auth y `eventos.equipo_id`) y roundtrips reales de repositorios (equipo/jugador/plantel/usuario + unique email); 6 tests (`a9014a0`). La suite rápida sigue en H2 con `schema.sql` (velocidad), pero el esquema productivo ya está cubierto por el test de fidelidad. **Requisito operacional que queda:** la URL JDBC de PostgreSQL sigue requiriendo `stringtype=unspecified` por el binding de enums PG (ya embebido en el URL default de dev y en el datasource del compose). | Ya no aplica (el drift de `V3` fue la prueba de valor: hoy un desvío así lo detectaría el test de fidelidad). | Mantener `PostgresFlywayIntegrationTest` al sumar migraciones nuevas (V7+ deben quedar cubiertas por la misma historia). |
| 6 | CI/CD | **Resuelto (2026-12-28, Fase 5).** `.github/workflows/ci.yml` en push(main)/PR: job backend (ubuntu-latest, Temurin 21 + cache Gradle, `./gradlew clean test --no-daemon --console=plain`; el Docker del runner ejecuta Testcontainers) y job frontend (pnpm 12.6.0 + Node 22 con cache, `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm lint`, `pnpm build`) (`45b011e`). `backend/Dockerfile` multi-stage + `backend/.dockerignore` + compose con servicio `app` (`1ca6170`). | Ya no aplica. | El primer run remoto de Actions queda a verificar tras el push del PR (validación local de YAML y comandos ya verde; no se afirma verde remoto antes de observarlo). |
| 7 | Documentación desactualizada | **Resuelto (2026-12-28, Fase 5).** Docs sincronizadas al cierre de F3/F4/F5: `ENVIRONMENT.md` reescrita (perfiles dev/prod, variables por entorno, Docker/CI, test profile H2 + Testcontainers), `ARCHITECTURE.md` con sección Operations, `README.md`/`AGENTS.md`/`MVP.md` con el estado F5, vault `VoleyTrack.md` con bloque de estado y RNF operacionales. | Ya no aplica. | — |
| 8 | Recarga de persistencia | **Resuelto.** `SetSpringDataRepository.findByPartidoIdOrderByNumSetAsc` ordena por `num_set ASC`; `SetRepositoryPortImpl.buscarPorPartido` lo usa; test de integración con sets persistidos 3,1,2 → `[1,2,3]` y `getSetActual().getNumeroSet()==3` (`PartidoPersistenciaIntegrationTest`). | Ya no aplica. | — |
| 9 | Recarga de persistencia | **Resuelto.** Test de integración `sustitucionRoundTripPreservaIdEquipoJugadoresTipoYTimestamp` en `PartidoPersistenciaIntegrationTest`: guarda set (`cambios_local` 5) y sustitución, recarga por `SetRepositoryPort.buscarPorId` y verifica id, equipo, jugadores, tipo, timestamp (truncado a millis) y contador. | Ya no aplica. | — |
| 10 | Fronteras transaccionales | **Resuelto.** Test `confirmarInicioPartidoRollsBackAllStateWhenSetPersistenceFails` en `GestorPartidoTransactionalIntegrationTest` con `@MockitoSpyBean` sobre `SetRepositoryPort`: falla el guardado del set después de guardar el partido y verifica en la base real que el partido sigue `PROGRAMADO` y el set `PENDIENTE`. | Ya no aplica. | — |
| 11 | Reglas de negocio | **Resuelto.** `Partido.iniciarSet()` rechaza el pedido si el partido está `FINALIZADO` o si algún lado ya alcanzó `setsParaGanar()`, lanzando `IllegalStateException("El partido ya está finalizado")` antes de crear el set; `GestorPartido.crearSet` lo mapea a `ReglaDeNegocioException` (409). Tests en `PartidoTest` y `PreparacionPartidoControllerTest`. | Ya no aplica. | — |
| 12 | Persistencia | **Resuelto (por diseño).** `EquipoRepositoryPortImpl.guardar` persiste sólo el equipo; las membresías se escriben siempre por `PlantelRepositoryPort` (`asignar`, `desasignar`, `actualizarMiembro`) y se rehidratan con `listarActivosPorEquipo` al cargar el equipo. `GestorEquipo` usa ese camino en crear/asignar/actualizar/desasignar. | Ya no aplica. | Mantener la regla: no escribir el plantel vía `EquipoRepositoryPort.guardar`. |
| 16 | Estadísticas | **Diferido.** La estadística de defensas (`DEFENSA`) se deja fuera de la proyección RF-14 en Fase 2: es difícil de medir en tiempo real sin registrar la acción defensiva y la alineación en cancha por punto. `Estadistica.defensas` existe como contador crudo, pero `EstadisticaValoresDTO` no lo expone. | El reporte y la UI no muestran defensas por ahora; no afecta el marcador ni las demás categorías (ATK, BLOQ, SAQ, ENF, REC). | Diferir hasta definir cómo capturar la acción defensiva y la alineación en cancha por punto; al implementarlo, agregar el campo al DTO y tests sin romper el contrato. |

## Resumen por severidad

| Severidad | Ítems |
|-----------|-------|
| **Alta** (bloquea el uso en runtime) | Ninguno |
| **Media** (bugs silenciosos / corrupción de datos) | Ninguno (la fidelidad del esquema quedó cubierta por el test de Testcontainers) |
| **Baja** (operacional / documentación) | Ninguno (#4, #6 y #7 resueltos en Fase 5) |
| **Diferido** (hallazgos de revisión, sin arreglar) | #16 (medición de defensas en tiempo real) |

## Checklist de verificación

- [x] Los controllers REST existen y responden (ítem #1)
- [x] `Equipo a = new Equipo(id, "A", null); Equipo b = new Equipo(id, "A", null); assert a.equals(b);` pasa (ítem #2, `Equipo`)
- [x] `Jugador` con el mismo ID compara por igualdad (ítem #2, `Jugador`)
- [x] Las membresías del plantel se escriben vía `PlantelRepositoryPort`; `EquipoRepositoryPort.guardar` persiste sólo el equipo (ítem #12)
- [x] Cargar un `Partido` cuya FK de equipo apunta a una fila inexistente lanza un error claro, no NPE al anotar (ítem #3)
- [x] `curl localhost:8080/actuator/health` devuelve `{"status":"UP"}` (ítem #4; verificado en compose real y por `ActuatorHealthIntegrationTest`)
- [x] Los tests de integración corren contra PostgreSQL real (Flyway o Testcontainers) (ítem #5; `PostgresFlywayIntegrationTest`, 6 tests)
- [ ] GitHub muestra un check verde en el PR (ítem #6; workflow creado y comandos validados localmente — el check remoto se verifica al abrir el PR de Fase 5)
- [x] `ENVIRONMENT.md` ya no afirma que Flyway está deshabilitado (ítem #7; reescrita en F5-5)
- [x] `findByPartidoId` devuelve los sets ordenados por `num_set ASC` (ítem #8)
- [x] Un test de integración prueba que una `Sustitucion` sobrevive el ida y vuelta guardar → cargar (ítem #9)
- [x] Un test de integración prueba que `confirmarInicioPartido` revierte ante fallo de persistencia (ítem #10)
- [x] `iniciarSet()` rechaza crear un set en un partido `FINALIZADO` (ítem #11)
