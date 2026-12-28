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
| 4 | Observabilidad | No hay dependencia de Spring Boot Actuator — falta `spring-boot-starter-actuator` en `build.gradle`. | Sin endpoint de salud, sin probes de readiness/liveness, sin métricas. Un orquestador no puede saber si la app está viva. | Agregar `spring-boot-starter-actuator` y exponer `/actuator/health`. El `docker-compose` ya hace healthcheck de PostgreSQL: la app debería tener el suyo. |
| 5 | Fidelidad de la base de test | Los tests usan H2 con `MODE=PostgreSQL`, `spring.flyway.enabled=false` y el DDL de un `schema.sql` mantenido a mano — **no** de las migraciones `V1__esquema_inicial.sql`..`V6__reconciliar_plantel.sql`. Los ENUM de PostgreSQL se reemplazan por `varchar` sin `CHECK`; no hay `jsonb` ni `BIGSERIAL`; la tabla `usuarios` entró al `schema.sql` con la Fase 3 (incluye `token_version`/`debe_cambiar_password` de `V5`) y el schema ya refleja el modelo de plantel correcto (`posicion` en `miembro_plantel`, sin `posicion` en `jugadores`), pero las migraciones siguen siendo la única fuente del esquema productivo y `pizarra_en_vivo`/`timeline` todavía no figuran. | **Confirmado en la práctica el 2026-10-10**: este desvío escondió que **todas las escrituras con columnas enum fallaban** contra PostgreSQL real (`column "estado" is of type estado_set_enum but expression is of type character varying`). Los 125 tests estaban verdes y la app no podía escribir una fila. Se resolvió agregando `?stringtype=unspecified` a la URL del datasource, pero la causa de fondo sigue. **Re-evidenciado el 2026-12-28**: el golden path de Fase 4 contra PostgreSQL real expuso que `V3` dejó `jugadores.posicion NOT NULL` y nunca agregó `miembro_plantel.posicion`; el schema de test a mano ya tenía el modelo correcto y ocultó el desvío. Se reconcilió con `V6__reconciliar_plantel.sql` (backfill + `NOT NULL` + baja de la columna en `jugadores`), sin reescribir migraciones aplicadas. | Habilitar Flyway en el perfil de test (`spring.flyway.enabled=true`) apuntando a la misma ruta de migraciones. Considerar un perfil de tests de integración con **Testcontainers** sobre PostgreSQL real. Como mínimo, un smoke test que corra `flyway migrate` y valide el esquema. |
| 6 | CI/CD | No hay pipeline — no hay `.github/workflows` ni `Dockerfile` de la app. | Cada cambio se compila y testea a mano. Sin barrera automática en los PRs. El `docker-compose.yml` sólo levanta PostgreSQL. | Agregar un workflow de GitHub Actions que corra `./gradlew test` en push/PR. Agregar un `Dockerfile` multi-stage para la app y sumarla al `docker-compose`. |
| 7 | Documentación desactualizada | `ENVIRONMENT.md` línea 39 dice "Flyway está deshabilitado en el perfil de test hasta que exista la primera migración real" — pero `V1__esquema_inicial.sql` ya existe. | Quien retome el proyecto puede creer que Flyway está deshabilitado a propósito y no darse cuenta de que hay que reactivarlo. | Actualizar `ENVIRONMENT.md` al estado real: la migración V1 existe; documentar el hueco de H2. |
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
| **Media** (bugs silenciosos / corrupción de datos) | #5 (fidelidad del schema de test) |
| **Baja** (operacional / documentación) | #4 (observabilidad), #6 (CI/CD), #7 (docs desactualizadas) |
| **Diferido** (hallazgos de revisión, sin arreglar) | #16 (medición de defensas en tiempo real) |

## Checklist de verificación

- [x] Los controllers REST existen y responden (ítem #1)
- [x] `Equipo a = new Equipo(id, "A", null); Equipo b = new Equipo(id, "A", null); assert a.equals(b);` pasa (ítem #2, `Equipo`)
- [x] `Jugador` con el mismo ID compara por igualdad (ítem #2, `Jugador`)
- [x] Las membresías del plantel se escriben vía `PlantelRepositoryPort`; `EquipoRepositoryPort.guardar` persiste sólo el equipo (ítem #12)
- [x] Cargar un `Partido` cuya FK de equipo apunta a una fila inexistente lanza un error claro, no NPE al anotar (ítem #3)
- [ ] `curl localhost:8080/actuator/health` devuelve `{"status":"UP"}` (ítem #4)
- [ ] Los tests de integración corren contra PostgreSQL real (Flyway o Testcontainers) (ítem #5)
- [ ] GitHub muestra un check verde en el PR (ítem #6)
- [ ] `ENVIRONMENT.md` ya no afirma que Flyway está deshabilitado (ítem #7)
- [x] `findByPartidoId` devuelve los sets ordenados por `num_set ASC` (ítem #8)
- [x] Un test de integración prueba que una `Sustitucion` sobrevive el ida y vuelta guardar → cargar (ítem #9)
- [x] Un test de integración prueba que `confirmarInicioPartido` revierte ante fallo de persistencia (ítem #10)
- [x] `iniciarSet()` rechaza crear un set en un partido `FINALIZADO` (ítem #11)
