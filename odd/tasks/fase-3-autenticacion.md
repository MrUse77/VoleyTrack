# Feature: Fase 3 — Autenticación y usuarios (RF-15, RF-17, RF-18)

**Status:** Fase 3 cerrada — 401 tests verdes; PR lista para abrir.
**Branch:** `feat/fase-3-autenticacion` (desde `main` `d9f865f`; issue #137).
**Fuentes:** `MVP.md` (Fase 3, M3.1..M3.6) · `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-15..RF-18, RNF-03/RNF-04, CU-01..CU-04) · `backend/src` (esqueleto de usuarios/auth) · `backend/TECHNICAL_DEBT.md` (#5 H2) · `frontend/src/features/auth/`.

## Specs

### S1 — RF-15: Registrar planillero

> El sistema voleyTrack debe permitir al usuario administrador crear una cuenta con el rol de planillero, solicitando: Nombre, Apellido, DNI, Telefono y Email.

### S2 — RF-17: Iniciar sesión

> El sistema voleyTrack debe permitir iniciar sesión en la aplicación.

### S3 — RF-18: Cambio de contraseña

> El sistema voleyTrack debe permitir a un usuario autenticado poder cambiar su contraseña.

### S4 — RNF-03: Contraseñas almacenadas encriptadas

> Las contraseñas de todos los usuarios (Admins y Planilleros) deben almacenarse en la base de datos de forma encriptada

### S5 — RNF-04: Rutas de escritura protegidas por tokens

> Las rutas de la API relacionadas con la creación de partidos y carga de puntos deben estar protegidas mediante tokens de autenticación, denegando el acceso a usuarios no autorizado.

### S6 — Decisión del usuario sobre clave temporal

> La clave temporal pero con cambio de clave obligatorio.

## Estado de partida (worktree sobre `main` `d9f865f`, 2026-12-27)

- **Dominio:** `Usuario` abstracto (`Long id`, `nombre`, `apellido`, `email`, `password`, `dni`, `RolUsuario rol`), `Admin` y `Planillero` (con `telefono`). `RolUsuario` tiene `ADMIN`/`PLANILLERO`. No hay versión de token ni flag de cambio obligatorio; `password` es un `String` sin hashing en dominio.
- **DTOs/ports esqueleto:** `IniciarSesionDTO(email, password)`, `SesionIniciadaDTO(String jwt)`, `CambiarContraseñaDTO(oldPassword, newPassword, newPassowrd2)` (typo), `PlanilleroDTO(nombre, apellido, int dni, String tel, email)`; `GestorUsuariosPort` declara `IniciarSesion`, `CambiarContraseña`, `CerrarSesion`; `GestorPlanilleroPort.crearPlanillero(PlanilleroDTO): void`; `GestorUsuarios` es un `@Service` vacío; `GestorPlanillero`/`GestorEmail` vacíos; `GestorEmailPort` vacío.
- **Persistencia:** tabla `usuarios` (`id bigserial`, `email UNIQUE`, `rol rol_usuario_enum`, `telefono` nullable) en `V1__esquema_inicial.sql`; `UsuarioEntity`/`UsuarioMapper`/`UsuarioRepositoryPortImpl` mapean los campos actuales. `backend/src/test/resources/schema.sql` **omite** `usuarios` (deuda #5).
- **Seguridad/HTTP/WS:** no hay `spring-boot-starter-security` en `backend/build.gradle`; todos los controllers están abiertos; WS `/ws/partidos/*` sin auth en `WebSocketConfig`; `ApiExceptionHandler` sólo mapea 404/409/400 con `ApiError(status, error, mensaje)`; no hay handlers 401/403.
- **Bootstrap/entorno:** no hay seed de admin ni propiedades de JWT/admin en `application.properties`.
- **Tests:** 338 tests verdes en `main`; no existen tests de usuarios/auth; H2 omite `usuarios`.

## Decisiones confirmadas (2026-12-27, respuestas del usuario)

1. **Sesión/token:** JWT HS256 enviado como `Authorization: Bearer <jwt>`, expiración configurable (8 h por defecto). Claim de versión contra `usuarios.token_version` (`V5__auth_usuarios.sql`): logout y cambio de contraseña incrementan la versión e invalidan todos los tokens previos del usuario (cumple CU-03).
2. **Protección y roles:**
   - **Público (sin token):** todos los `GET` de `/api/**` (catálogo, partidos, pizarra, estadísticas, opciones de punto), `/api/usuarios/login` y el WS `/ws/partidos/*` (el invitado ve pizarra y estadísticas).
   - **ADMIN:** todas las mutaciones de `/api/equipos/**` y `/api/jugadores/**` (catálogo/plantel) + `POST /api/usuarios/planilleros`. También puede operar partidos.
   - **ADMIN o PLANILLERO:** mutaciones de `/api/partidos/**` (partidos, sets/alineación/saque/inicio/sustituciones, puntos) + `PUT /api/usuarios/password` y `POST /api/usuarios/logout`.
   - **Debe cambiar contraseña:** un usuario con `debeCambiarPassword=true` sólo puede usar `PUT /api/usuarios/password` y `POST /api/usuarios/logout` entre las rutas autenticadas; cualquier otra mutación protegida responde 403.
3. **Primer admin:** bootstrap al arrancar; si no existe ningún `ADMIN`, crea uno con `app.admin.email`/`app.admin.password` (env `APP_ADMIN_EMAIL`/`APP_ADMIN_PASSWORD`) usando BCrypt. Idempotente; defaults de desarrollo documentados, override por entorno; nunca se loguea la contraseña.
4. **Alta de planillero:** el sistema genera una contraseña temporal aleatoria, la almacena hasheada con BCrypt y la devuelve **una única vez** en la respuesta 201 del alta (no hay mail: RF-16/RF-19 fuera del MVP). El planillero queda con `debeCambiarPassword=true` y debe cambiarla antes de operar. Excepción explícita a M3.6: la única respuesta que contiene una clave en claro es ese campo `passwordTemporal` del 201 de alta; nunca se devuelve el hash ni la clave en login/logout/cambio/otras respuestas.
5. **Alcance:** sólo backend (API/seguridad/WS) en Fase 3; sin frontend (Fase 4), sin mails (`GestorEmail` sigue vacío/no-op). Los issues `#118`–`#122` quedan como follow-ups fuera de F3.
6. **Reparto de trabajo:** el agente escribe specs, tareas, tests RED y documentación; el usuario escribe el código de producción. Un commit por tarea cuando la suite queda verde.
7. **Value object Password dueño del hasheo + interfaz pura `PasswordHasher`:** el usuario preguntó por qué `Password` no hasheaba y eligió que `Password` sea el dueño del hasheo mediante la interfaz de dominio pura `PasswordHasher` (`String hashear(String passwordPlano)`, `boolean coincide(String passwordPlano, String passwordHash)`); la implementación BCrypt vive sólo en un adaptador de infraestructura (Spring Security `BCryptPasswordEncoder`, F3-2). Las contraseñas se crean con `Password.crear(claveEnClaro, hasher)`, se cargan de persistencia con `Password.desdeHash(hash)` y se verifican con `password.verificar(claveEnClaro, hasher)`. No existe `PasswordEncoderPort`; el dominio no conoce Spring Security.

## Contrato HTTP, DTOs, dominio y seguridad

### Endpoints (`UsuarioController`, base `/api/usuarios`)

| Método y ruta | Auth | Request | Respuesta feliz | Errores |
|---|---|---|---|---|
| `POST /api/usuarios/login` | Público | `IniciarSesionDTO(email, password)` | `200 SesionIniciadaDTO(jwt, debeCambiarPassword)` | `400` validación; `401` `ApiError(401, "Unauthorized", "Credenciales incorrectas")` |
| `POST /api/usuarios/logout` | Bearer (autenticado; permitido con cambio pendiente) | — | `204` | `401` sin token/inválido/revocado |
| `PUT /api/usuarios/password` | Bearer (autenticado; permitido con cambio pendiente) | `CambiarContraseñaDTO(oldPassword, newPassword, newPassword2)` | `204` | `400` validación; `401`; `409` `"La contraseña actual es incorrecta"` o `"La contraseña nueva no coincide con la confirmación"` |
| `POST /api/usuarios/planilleros` | Bearer ADMIN (rechaza cambio pendiente) | `PlanilleroDTO(nombre, apellido, dni, telefono, email)` | `201 PlanilleroCreadoDTO(id, nombre, apellido, dni, telefono, email, passwordTemporal)` | `400` validación; `401`; `403` rol; `409` `"El email ya está registrado: <email>"` |

- **DTOs de entrada** (`application/dto/in`):
  - `IniciarSesionDTO(String email, String password)` con `@NotBlank` en ambos y `@Email` en email.
  - `CambiarContraseñaDTO(String oldPassword, String newPassword, String newPassword2)` (se corrige el typo `newPassowrd2`): `@NotBlank` en los tres; `@Size(min = 8)` en `newPassword` y `newPassword2`.
  - `PlanilleroDTO(String nombre, String apellido, String dni, String telefono, String email)` (se normaliza: `dni` String, `tel` → `telefono`): `@NotBlank` en nombre/apellido/dni/telefono/email y `@Email` en email.
- **DTOs de salida** (`application/dto/out`):
  - `SesionIniciadaDTO(String jwt, boolean debeCambiarPassword)`.
  - `PlanilleroCreadoDTO(Long id, String nombre, String apellido, String dni, String telefono, String email, String passwordTemporal)`.
- **Contraseña temporal:** generada por el sistema (aleatoria, al menos 12 caracteres) y hasheada con `Password.crear(claveTemporal, hasher)` (adaptador BCrypt) antes de guardar; el planillero se persiste con rol `PLANILLERO` y `debeCambiarPassword=true`. La respuesta 201 es la única vez que se expone `passwordTemporal`.
- **Credenciales:** email inexistente o contraseña incorrecta → mismo `401 "Credenciales incorrectas"`. Usuario con `debeCambiarPassword=true`: login permitido (devuelve `jwt` y `debeCambiarPassword=true`), pero sólo puede cambiar contraseña o hacer logout; resto de mutaciones autenticadas → `403` con `mensaje = "Debe cambiar la contraseña"`.
- **Cambio de contraseña:** valida contraseña actual contra el hash (incorrecta → `409 "La contraseña actual es incorrecta"`), nueva vs confirmación (`409 "La contraseña nueva no coincide con la confirmación"`), guarda el nuevo hash BCrypt, limpia `debeCambiarPassword`, incrementa `token_version`; el token usado queda inválido (`401` en el siguiente request) y hay que loguearse de nuevo. Aplica también a ADMIN.
- **Logout:** incrementa `token_version`; el token usado y cualquier otro emitido con la versión anterior quedan inválidos (`401`).
- **Autenticación:** `Authorization: Bearer <jwt>`; token ausente/inválido/expirado/versión desactualizada → `401 ApiError(401, "Unauthorized", "No autenticado")`. Rol insuficiente → `403 ApiError(403, "Forbidden", "Acceso denegado")`. Los errores de seguridad usan el mismo formato `ApiError(status, error, mensaje)`.

### Configuración JWT y arranque

- `app.jwt.secret` (`APP_JWT_SECRET`): secreto HS256; default de desarrollo documentado en `application.properties` (mínimo 32 bytes), override por entorno en prod.
- `app.jwt.expiration-minutes`: default `480` (8 h); override `APP_JWT_EXPIRATION_MINUTES`.
- `app.admin.email` (`APP_ADMIN_EMAIL`) y `app.admin.password` (`APP_ADMIN_PASSWORD`): bootstrap del primer ADMIN si no existe ninguno; defaults de desarrollo documentados en `application.properties` y `backend/ENVIRONMENT.md`; nunca se loguea `password`. Si no hay admin y faltan/están vacías las propiedades, no crea nada; si ya existe un ADMIN, no duplica ni modifica.
- Dependencias: `spring-boot-starter-security` (y `spring-security-crypto` para el adaptador BCrypt); todos los hashes pasan por `Password.crear(raw, hasher)` con el adaptador BCrypt de `PasswordHasher`.

### Dominio y persistencia

- Migración `backend/src/main/resources/db/migration/V5__auth_usuarios.sql`:
  ```sql
  ALTER TABLE usuarios ADD COLUMN token_version integer NOT NULL DEFAULT 0;
  ALTER TABLE usuarios ADD COLUMN debe_cambiar_password boolean NOT NULL DEFAULT false;
  ```
  Actualizar también `backend/src/test/resources/schema.sql` (tabla `usuarios` H2 con `token_version`/`debe_cambiar_password`, deuda #5) y `backend/schema.sql` en paridad.
- **Value object `Password`** (`domain/Password`, clase final inmutable con constructor privado): fábricas estáticas únicas:
  - `public static Password crear(String passwordPlano, PasswordHasher hasher)`: valida política (null/blanco/largo < 8 → `IllegalArgumentException("La contraseña debe tener al menos 8 caracteres")`; 8 espacios también falla) y devuelve `new Password(hasher.hashear(passwordPlano))` validando además que el hash no sea null/blanco (`"La contraseña no puede estar vacía"`).
  - `public static Password desdeHash(String hash)`: rechaza null/blanco con `IllegalArgumentException("La contraseña no puede estar vacía")`; la usa la persistencia/tests para reconstruir.
  - `public String hash()`: hash crudo para persistencia/BCrypt; `equals`/`hashCode` por hash; `toString()` devuelve exactamente `"Password(***)"` (nunca filtra hash ni clave en claro).
  - `public boolean verificar(String passwordPlano, PasswordHasher hasher)`: delega en `hasher.coincide(passwordPlano, this.hash)`.
- **Interfaz de dominio pura `PasswordHasher`** (`domain/PasswordHasher`): `String hashear(String passwordPlano);` y `boolean coincide(String passwordPlano, String passwordHash);`. Sin Spring Security en dominio; el adaptador BCrypt de infraestructura la implementa (F3-2). La clave en claro sólo existe en DTOs de entrada y en la llamada a `Password.crear`/`verificar`; el dominio guarda sólo hashes dentro de `Password`.
- `Usuario` guarda `Password password`; `getPassword()` devuelve `Password`.
- `Usuario` mantiene los campos actuales y agrega:
  - `int getTokenVersion()` (default 0);
  - `boolean isDebeCambiarPassword()` (default false);
  - `void cerrarSesion()`: incrementa `tokenVersion` en 1;
  - `void cambiarPassword(Password nuevoPassword)`: reemplaza `password`, pone `debeCambiarPassword=false` e incrementa `tokenVersion` en 1.
- Constructores: `Admin(String nombre, String apellido, String email, Password password, String dni)` y `Planillero(String nombre, String apellido, String email, Password password, String dni, String telefono)` crean la entidad con `id=null` (lo asigna la secuencia `bigserial` al insertar), `tokenVersion=0`; el alta de `Admin` deja `debeCambiarPassword=false` y el alta de `Planillero` lo deja en `true`. Cada uno conserva la sobrecarga de reconstrucción `(Long id, ..., int tokenVersion, boolean debeCambiarPassword)` para persistencia/mapeo.
- `UsuarioEntity.password` sigue siendo `String` en base de datos (columna de hash); el mapper convierte con `Password.desdeHash(entity.getPassword())` al leer y `entity.setPassword(usuario.getPassword().hash())` al escribir. `UsuarioEntity`/`UsuarioMapper` mapean además `tokenVersion` ↔ `token_version` y `debeCambiarPassword` ↔ `debe_cambiar_password`; `UsuarioRepositoryPortImpl` no cambia sus métodos (`guardar`, `buscarPorId`, `buscarPorEmail`, `buscarTodos`).
- No existe `PasswordEncoderPort`: application/gestores usan `Password.crear(raw, hasher)` para crear, `password.verificar(raw, hasher)` para verificar y guardan `Password` en `Usuario`; el hasher se inyecta como dominio `PasswordHasher` (implementado por el adaptador BCrypt).
- `GestorUsuariosPort` (firma objetivo):
  ```java
  SesionIniciadaDTO iniciarSesion(IniciarSesionDTO datos);
  void cambiarContraseña(Long usuarioId, CambiarContraseñaDTO datos);
  void cerrarSesion(Long usuarioId);
  ```
  `GestorUsuarios` los implementa sobre `UsuarioRepositoryPort`, `PasswordHasher` (`Password.crear`/`verificar`) y emisión/validación JWT.
- `GestorPlanilleroPort` (firma objetivo): `PlanilleroCreadoDTO crearPlanillero(PlanilleroDTO datos)`; `GestorPlanillero` genera la clave temporal, hashea y guarda el `Planillero` con `debeCambiarPassword=true`.
- `GestorEmailPort`/`GestorEmail`: sin uso en F3 (mails fuera de alcance).

## Tasks

| ID | Tarea | Specs | Commit sugerido |
|----|-------|-------|-----------------|
| F3-1 | Dominio/persistencia de versión de token, cambio obligatorio y `V5` | S4, S6 | `feat(usuarios): versionar sesiones y cambio obligatorio de contraseña` — **hecho en `26798c5`** |
| F3-2 | Seguridad JWT/BCrypt, login/logout/cambio, protección de rutas y errores 401/403 | S2–S5 | `feat(seguridad): autenticar con JWT y proteger escrituras` — **hecho en c8a8661** |
| F3-3 | Alta de planillero con clave temporal, cambio obligatorio y flujo de roles | S1, S4, S6 | `feat(usuarios): crear planillero con clave temporal` — **hecho en 81a4c31** |
| F3-4 | Bootstrap del primer admin por propiedades + tests de arranque | S4, S5 | `feat(usuarios): aprovisionar admin inicial` — **hecho en `8ef8da6`** |
| F3-5 | Cierre: suite verde, docs RF/RNF/MVP/ARCHITECTURE/ENVIRONMENT, issue/PR | — | `docs(fase-3): cerrar autenticacion y usuarios` — **hecho** |

Regla general: un commit por tarea, tests junto con el código, `cd backend && ./gradlew cleanTest test` en verde antes de cada commit. El agente escribe tests RED y docs; el usuario implementa producción. Los commits se registran en esta tabla.

### F3-1 — Dominio y persistencia de sesiones/contraseña

- [x] Test RED de dominio `PasswordTest` (6 tests): `crear` + `verificar` con `PasswordHasher` fake (el hasher recibe la clave en claro, se guarda su hash, `verificar` true con la clave correcta y false con otra); `crear` rechaza null/blanco/7 caracteres/8 espacios con mensaje exacto `"La contraseña debe tener al menos 8 caracteres"`; `crear` rechaza hash vacío del hasher; `desdeHash` acepta hash y rechaza null/blanco con `"La contraseña no puede estar vacía"`; igualdad/hashCode por hash; `toString()` exacto `"Password(***)"` sin hash ni clave en claro.
- [x] Tests de dominio `UsuarioSesionTest` (6 tests): valores default (`tokenVersion=0`, `debeCambiarPassword=false`); `cerrarSesion()` incrementa versión y conserva flag; `cambiarPassword(Password.desdeHash(...))` cambia `password`, limpia flag e incrementa versión una vez; constructores completos de `Admin`/`Planillero` con `Password` preservan versión/flag; constructores viejos siguen funcionando con defaults. Los tests construyen `Password` con `Password.desdeHash(...)`.
- [x] Test de persistencia `UsuarioPersistenciaIntegrationTest` (4 tests): guardar/leer `Admin` y `Planillero` con `Password.desdeHash(...)`, `tokenVersion`/`debeCambiarPassword` no default (roundtrip H2); actualizar `cerrarSesion()`/`cambiarPassword(Password.desdeHash(...))` y verificar que se persiste sin duplicar fila; aserciones por `getPassword().hash()` o `getPassword().equals(Password.desdeHash(...))`. Tabla `usuarios` agregada a `src/test/resources/schema.sql` (deuda #5); `V5__auth_usuarios.sql` y `backend/schema.sql` creados con `token_version`/`debe_cambiar_password`.
- [x] Tests en verde tras implementación; `cd backend && ./gradlew cleanTest test` — **354 tests verdes** (338 base + 16 nuevos), 0 fallos/errores.

**Listo cuando:** dominio y persistencia conservan versión de token y flag de cambio obligatorio; la suite sigue verde.

### F3-2 — Seguridad JWT/BCrypt, login/logout/cambio y protección de rutas

- [x] Agregar `spring-boot-starter-security`, configuración JWT (`app.jwt.*`), `V5`/propiedades y `GestorUsuarios`/`UsuarioController` con login/logout/cambio; implementar adaptador BCrypt (Spring Security `BCryptPasswordEncoder`) que implemente la interfaz de dominio `PasswordHasher` (no hay `PasswordEncoderPort`); tests que verifiquen que el hash guardado se verifica vía `Password.verificar(raw, hasher)`; login/verificación de credenciales usan `Password.verificar` con el hasher BCrypt; adaptar `ApiExceptionHandler`/handlers de seguridad para 401/403 con `ApiError`; WS `/ws/partidos/*` y GETs públicos; mutaciones protegidas según matriz de roles y `debeCambiarPassword`.
- [x] Tests RED de integración HTTP/seguridad (`AutenticacionSeguridadIntegrationTest` o equivalente):
  - login ok (email/contraseña) → 200 con `jwt` no vacío y `debeCambiarPassword=false`; credenciales inválidas (email inexistente/contraseña mal) → 401 `ApiError(401,"Unauthorized","Credenciales incorrectas")`; campos inválidos → 400.
  - usuario guardado con hash BCrypt (nunca en claro en DB); login con contraseña en claro funciona contra hash.
  - mutaciones públicas/protegidas: GETs de catálogo/partidos/pizarra/estadísticas sin token → 200 (públicos); POST/PUT/DELETE de escritura sin token → 401 `ApiError(401,"Unauthorized","No autenticado")`; token inválido/alterado → 401; token de planillero en ruta admin (`POST /api/equipos`, `POST /api/usuarios/planilleros`, etc.) → 403 `ApiError(403,"Forbidden","Acceso denegado")`; planillero/admin en rutas compartidas de partidos → no 401/403.
  - logout: 204, después el mismo token en una ruta autenticada → 401 (versión incrementada).
  - cambio de contraseña: 204; token usado queda 401; login con clave vieja 401, con clave nueva 200; contraseña actual incorrecta → 409 `"La contraseña actual es incorrecta"`; nueva/confirmación no coinciden → 409 `"La contraseña nueva no coincide con la confirmación"`; nueva < 8 → 400; sin token → 401.
  - usuario con `debeCambiarPassword=true` (sembrado en repositorio con flag): login 200 con `debeCambiarPassword=true`; mutación compartida/admin → 403 `"Debe cambiar la contraseña"`; `PUT /api/usuarios/password` permitido (204) y luego login normal; logout permitido.
- [x] Tests RED escritos — `AutenticacionSeguridadIntegrationTest` (36 casos, clase `@SpringBootTest(properties = {app.admin.email=, app.admin.password=, app.jwt.secret=test-jwt-secret-key-para-autenticacion-32bytes, app.jwt.expiration-minutes=60})` + `@ActiveProfiles("test")` + `@AutoConfigureMockMvc` + `@Sql(/schema.sql, BEFORE_TEST_CLASS)`, usuarios sembrados por `UsuarioRepositoryPort` + `PasswordHasher` con `Password.crear`, emails únicos por test):
  - [ ] login OK → 200 con `jwt` no vacío y `debeCambiarPassword=false` (`loginConCredencialesValidasDevuelve200ConJwtYFlagFalse`).
  - [ ] email inexistente y contraseña incorrecta → 401 `ApiError(401,"Unauthorized","Credenciales incorrectas")` (`loginConEmailInexistenteOPasswordIncorrectaDevuelve401CredencialesIncorrectas`).
  - [ ] campos inválidos (password vacía, email malformado) → 400 (`loginConCamposInvalidosDevuelve400`).
  - [ ] la respuesta de login no expone password ni hash (`loginNoExponePasswordNiHash`).
  - [ ] BCrypt: hash persistido ≠ clave en claro, empieza con `$2`, `verificar` true con la clave correcta y false con otra (`passwordSeAlmacenaHasheadaConBcryptYVerifica`).
  - [ ] GETs públicos sin token → 200 (`lecturasPublicasSinTokenResponden200`); pizarra/estadísticas de partido inexistente → 404, no 401/403 (`pizarraYEstadisticasSinTokenDePartidoInexistenteResponden404`).
  - [ ] 19 rutas de escritura sin token → 401 `ApiError(401,"Unauthorized","No autenticado")` (`escriturasSinTokenResponden401NoAutenticado`, `@ParameterizedTest` sobre `rutasProtegidas()`: equipos/jugadores CRUD + plantel, partidos/sets/alineación/saque/inicio/sustituciones, logout, password, planilleros).
  - [ ] token alterado → 401 `"No autenticado"` (`tokenAlteradoResponde401NoAutenticado`).
  - [ ] planillero en rutas admin (`POST /api/equipos`, `POST /api/jugadores`, `POST /api/usuarios/planilleros`) → 403 `ApiError(403,"Forbidden","Acceso denegado")` (`planilleroRecibe403AccesoDenegadoEnRutasDeAdmin`).
  - [ ] admin y planillero alcanzan ruta compartida `POST /api/partidos` con body vacío → 400 (no 401/403) (`adminYPlanilleroAlcanzanRutasCompartidasDePartidos`).
  - [ ] logout → 204 y el token queda 401 (`logoutInvalidaElToken`).
  - [ ] cambio de contraseña feliz → 204, token usado 401, login viejo 401, login nuevo 200 flag false (`cambiarPasswordInvalidaTokenYPermiteLoginConLaNueva`); actual incorrecta → 409 `"La contraseña actual es incorrecta"`; nueva/confirmación distinta → 409 `"La contraseña nueva no coincide con la confirmación"`; nueva < 8 → 400; ADMIN también puede cambiar (`adminTambienPuedeCambiarSuPassword`).
  - [ ] flujo de cambio obligatorio: planillero sembrado con flag → login 200 flag true → `POST /api/partidos` → 403 `"Debe cambiar la contraseña"` → logout 204 → re-login → `PUT password` 204 → token 401 → login nueva clave 200 flag false → `POST /api/partidos` body vacío → 400 (`usuarioConCambioObligatorioSoloPuedeCambiarPasswordOHacerLogout`).
- [x] Actualizar tests existentes de controllers/integración HTTP para la nueva seguridad (obtener token de admin/planillero sembrado o login; mantener públicos los GETs) y verificar que no se filtran credenciales/hashes en respuestas.
- [x] Tests en verde; suite completa verde.

**Listo cuando:** login/logout/cambio funcionan con JWT/BCrypt/versión y todas las rutas de escritura responden 401/403 según matriz; lecturas y WS siguen públicas.

### F3-3 — Alta de planillero con clave temporal y cambio obligatorio

- [x] Implementar `PlanilleroDTO(nombre, apellido, dni, telefono, email)` normalizado (`dni` String, `tel` → `telefono`), `PlanilleroCreadoDTO(Long id, String nombre, String apellido, String dni, String telefono, String email, String passwordTemporal)` y endpoint `POST /api/usuarios/planilleros` (solo ADMIN; puede implementarse en `GestorUsuarios.crearPlanillero` o `GestorPlanillero`, los tests son HTTP); clave temporal aleatoria (≥12) hasheada con `Password.crear(claveTemporal, hasher)` (adaptador BCrypt), `debeCambiarPassword=true`, email único; sin mail.
- [x] Tests RED escritos — `PlanilleroAltaIntegrationTest` (6 casos, mismos properties/estilo de `AutenticacionSeguridadIntegrationTest`):
  - [ ] alta con token admin → 201 `PlanilleroCreadoDTO` con `id` numérico no nulo, datos y `passwordTemporal` no vacío (≥12); rol PLANILLERO en DB; hash BCrypt (`$2`) distinto de la clave temporal y `Password.verificar(passwordTemporal, hasher)` true / clave incorrecta false; `debeCambiarPassword=true`; el cuerpo 201 no contiene `$2` ni campo `password` (`altaConTokenAdminDevuelve201ConDatosYPasswordTemporal`).
  - [ ] sin token → 401 `ApiError(401,"Unauthorized","No autenticado")` (`altaSinTokenDevuelve401NoAutenticado`).
  - [ ] token planillero → 403 `ApiError(403,"Forbidden","Acceso denegado")` (`altaConTokenPlanilleroDevuelve403AccesoDenegado`).
  - [ ] validaciones (`nombre/apellido/dni/telefono/email` blank o email malformado) → 400 y nada persistido (`altaConCamposBlankDevuelve400YPersisteNada`).
  - [ ] email duplicado (ya admin o ya planillero) → 409 `ApiError(409,"Conflict","El email ya está registrado: <email>")` sin duplicar fila (`altaConEmailDuplicadoDevuelve409YPersisteNada`).
  - [ ] flujo de cambio obligatorio: admin crea planillero → login con `passwordTemporal` devuelve `debeCambiarPassword=true` → `POST /api/partidos` → 403 `"Debe cambiar la contraseña"` → `PUT /api/usuarios/password` 204 → token viejo 401 → login con temporal 401 `"Credenciales incorrectas"` → login con clave nueva 200 `debeCambiarPassword=false` → `POST /api/partidos` body vacío → 400 (`planilleroCreadoDebeCambiarPasswordAntesDeOperar`).
- [x] Tests en verde; suite completa verde.

**Listo cuando:** un admin crea un planillero, éste recibe clave temporal, debe cambiarla y recién entonces puede operar partidos.

### F3-4 — Bootstrap del primer admin

- [x] Contrato de producción `adapter/in/bootstrap/AdminBootstrap` (`@Component`, implementa `ApplicationRunner`): constructor público `(UsuarioRepositoryPort usuarioRepo, PasswordHasher passwordHasher, @Value("${app.admin.email:}") String email, @Value("${app.admin.password:}") String password)` y método público `void inicializar()`; `run(ApplicationArguments args)` delega en `inicializar()`.
- [x] Comportamiento de `inicializar()`: si email/password son null o blank → no-op sin excepción y sin guardar; si `usuarioRepo.buscarTodos()` ya contiene un usuario con `RolUsuario.ADMIN` → no-op (no crea ni modifica ningún usuario, aunque el email configurado difiera); si no, crea `new Admin("Admin", "VoleyTrack", email, Password.crear(password, passwordHasher), null)` — nombres `"Admin"`/`"VoleyTrack"`, id null para que la secuencia bigserial asigne el id al insertar, `tokenVersion=0`, `debeCambiarPassword=false`, hash BCrypt del adaptador — y lo guarda con `usuarioRepo.guardar(...)`; nunca loguea la contraseña.
- [x] Properties: `application.properties` agrega `app.admin.email=${APP_ADMIN_EMAIL:admin@voleytrack.local}` y `app.admin.password=${APP_ADMIN_PASSWORD:admin1234}` (defaults de desarrollo documentados); `application-test.properties` queda con ambas en blanco (`app.admin.email=` / `app.admin.password=`) para que los contextos sin properties explícitas no bootstrapeen (antes `example@example.com`/`1234`, clave demasiado corta para `Password.crear`), conservando las props JWT de test.
- [x] Tests RED escritos — `AdminBootstrapTest` (4 casos, JUnit puro sin Spring, fake en memoria de `UsuarioRepositoryPort` + `PasswordHasher` falso `hash(<clave>)`):
  - [ ] `inicializarCreaAdminCuandoNoHayNingunAdmin`: repo vacío → guarda 1; `Admin` con rol ADMIN, nombres `Admin`/`VoleyTrack`, email configurado, `getPassword().hash()` igual a `hash(ClaveAdmin123)` (no la clave en claro), `verificar` true con la clave correcta y false con otra, `debeCambiarPassword=false`, `tokenVersion=0`, id null.
  - [ ] `inicializarNoDuplicaNiModificaSiYaExisteAdmin`: repo precargado con un `Admin` existente (id 7, email `otro@admin.local`, `Password.desdeHash("hash-viejo")`, versión 2) → sigue en 1 usuario y sin cambios, aunque el email/clave configurados difieran.
  - [ ] `inicializarNoHaceNadaSiFaltanEmailOPassword`: combos null/blank/`"   "` en email y/o password → sin excepción (`assertThatCode`) y sin guardar en todos.
  - [ ] `inicializarDosVecesEsIdempotente`: primera llamada guarda 1; segunda no agrega y conserva el mismo objeto/campos.
- [x] Tests RED escritos — `AdminBootstrapIntegrationTest` (`@SpringBootTest(properties = {app.admin.email=bootstrap.f34@example.com, app.admin.password=ClaveBootstrap123, app.jwt.*})` + `@ActiveProfiles("test")` + `@AutoConfigureMockMvc` + `@Sql(/schema.sql, BEFORE_TEST_CLASS)` + `@ExtendWith(OutputCaptureExtension.class)`):
  - [ ] `contextoConPropiedadesCreaAdminHasheadoYPermiteLogin`: el arranque del contexto crea el admin (buscar por email → presente, `Admin`, rol ADMIN, hash `$2` ≠ clave en claro, `verificar` true/false, flag false, versión 0); login con las credenciales configuradas → 200 con `jwt` no vacío y `debeCambiarPassword=false`, cuerpo sin `$2` ni la clave; `adminBootstrap.inicializar()` otra vez → sigue 1 usuario con ese email y el login sigue 200; `CapturedOutput.getAll()` no contiene la clave (ningún log de contraseña).
- [x] Tests en verde; suite completa verde.

**Listo cuando:** la app arranca y aprovisiona el primer admin desde entorno de forma idempotente y segura.

### F3-5 — Cierre de fase

- [x] `cd backend && ./gradlew cleanTest test` completo en verde: **401 tests** (354 base + 36 auth + 6 planillero + 5 bootstrap), 0 fallos/errores; `git status` sin archivos ajenos (`.openidea/` ignorado).
- [x] Commits por tarea con hashes registrados en la tabla de Tasks y cierre F3-5: `26798c5` (F3-1), `c8a8661` (F3-2), `81a4c31` (F3-3), `8ef8da6` (F3-4) + commit de docs de F3-5.
- [x] Actualizar `DocsAnalisis/DocsAnalisis/VoleyTrack.md` (RF-15/17/18 Implementado backend; RF-16/19 fuera del MVP; RNF-03/04 cubiertos; preservar formato), `MVP.md` (Fase 3 tildada con commits), `odd/tasks/fase-3-autenticacion.md` (checks + Log L17), `backend/TECHNICAL_DEBT.md` (nota H2/usuarios; mails fuera de MVP), `AGENTS.md`/`README.md`/`backend/ARCHITECTURE.md`/`backend/ENVIRONMENT.md` (JWT, env admin, endpoints/estado).
- [x] Preparar la cadena de PR de Fase 3 con issue #137: PR `feat/fase-3-autenticacion` → `main` listo para abrir tras el commit de docs (squash de la fase apilada, como F0–F2). Golden path autenticado cubierto por tests: bootstrap de admin + login (`AdminBootstrapIntegrationTest`), alta de planillero con cambio obligatorio hasta operar partidos (`PlanilleroAltaIntegrationTest`), pizarra/estadísticas y GETs públicos sin token (`AutenticacionSeguridadIntegrationTest`).

**Listo cuando:** Fase 3 cerrada, suite verde, docs al día y PR/issue ordenados.

## Log

- L1 — 2026-12-27 — «Vamos con F3 que aca si hay que tocar mucho creo, segui manteniendo el formato de F2 F1 y F0 ademas de ya ir viendo el tema de las issues y PRs».
- L2 — 2026-12-27 — Decisiones confirmadas por el usuario: JWT HS256 con revocación por versión (`token_version`); catálogo admin, operación de partidos admin+planillero, GET/WS públicos; primer admin por bootstrap de propiedades de entorno; alta de planillero con clave temporal y cambio obligatorio; el agente escribe specs/tareas/tests RED/docs y el usuario código de producción. Branch `feat/fase-3-autenticacion` e issue #137 creados.
- L3 — 2026-12-27 — Aclaración del usuario sobre clave inicial: «La clave temporal pero con cambio de clave obligatorio. Igualmente vos solo escribis las tareas specs y demas yo codeo». Se documenta la excepción de exponer `passwordTemporal` una única vez en el 201 de alta (sin mails RF-16/RF-19).
- L4 — 2026-12-27 — F3-1 tests RED escritos (sólo test): `UsuarioSesionTest` (6 tests de constructores/defaults/`cerrarSesion`/`cambiarPassword`) y `UsuarioPersistenciaIntegrationTest` (4 tests de roundtrip/actualización H2); `backend/src/test/resources/schema.sql` agrega tabla `usuarios` con `token_version`/`debe_cambiar_password` (deuda #5). `./gradlew compileTestJava` falla con 39 errores esperados por la API de dominio aún inexistente. Pendiente producción F3-1: `Usuario`, `Admin`, `Planillero`, `UsuarioEntity`/`Mapper`, migración `V5__auth_usuarios.sql`, `schema.sql` productivo y tabla H2.
- L5 — 2026-12-27 — El usuario propuso modelar `Password` como clase exclusiva; se eligió su opción recomendada: value object `Password` en dominio (record inmutable, envuelve sólo el hash, `toString()` enmascarado `Password(***)`) + port `PasswordEncoderPort` en application/out (adaptador BCrypt en F3-2); la clave en claro sólo vive en DTOs/encoder, sin Spring Security en dominio. Tests y contrato ajustados: `PasswordTest` nuevo (3 tests), `UsuarioSesionTest` y `UsuarioPersistenciaIntegrationTest` usan `new Password(...)` en constructores, `getPassword()`, `cambiarPassword(new Password(...))` y `getPassword().hash()`; doc actualizada (contrato dominio/persistencia, checklists F3-1/F3-2/F3-3).
- L6 — 2026-12-27 — El usuario preguntó por qué `Password` no hasheaba; se decidió que `Password` sea el dueño del hasheo vía la interfaz pura de dominio `PasswordHasher` (`hashear`/`coincide` sobre `String`): `Password.crear(raw, hasher)` valida política y guarda el hash, `password.verificar(raw, hasher)` delega en `coincide`, y `Password.desdeHash(hash)` reconstruye desde persistencia. Se aclaró que la implementación BCrypt (Spring Security `spring-security-crypto`, `BCryptPasswordEncoder`) proviene de un adaptador de infraestructura (F3-2) y permanece fuera del dominio; no hay `PasswordEncoderPort`. Tests y contrato actualizados: `PasswordTest` reescrito (6 tests), `UsuarioSesionTest`/`UsuarioPersistenciaIntegrationTest` pasan a `Password.desdeHash(...)`; doc actualizada (decisión 7, dominio/persistencia, F3-1..F3-4).
- L7 — 2026-12-27 — F3-1 cerrado: dominio `Password` (`crear`/`desdeHash`/`verificar`/`hash`/equals-hashCode/toString `Password(***)`), `PasswordHasher` en domain, `Usuario`/`Admin`/`Planillero` con `tokenVersion`/`debeCambiarPassword`/`cerrarSesion`/`cambiarPassword`, mapper/entity y `V5__auth_usuarios.sql` + `backend/schema.sql`; corregidos `Planillero` (rol PLANILLERO), `cambiarPassword` incondicional con incremento de versión, `UsuarioMapper.toEntity` con campos nuevos y bug de longitudes en `PasswordTest`. Suite completa: **354 tests verdes** (0 fallos/errores).
- L8 — 2026-12-27 — F3-1 commiteado como `26798c5` (`feat(usuarios): versionar sesiones y cambio obligatorio de contraseña`, 705 líneas cambiadas por el autor en 1 commit; supera el corte de ~400 y mantiene la forma de entrega de PRs apilados por fase como F0–F2). Suite en ese punto: **354 tests verdes**.
- L9 — 2026-12-27 — F3-2 tests RED escritos (sólo test): `AutenticacionSeguridadIntegrationTest` con 36 casos (login 200/401/400 sin exposición de password/hash, BCrypt `$2` + `verificar`, GETs públicos y pizarra/estadísticas 404, 19 escrituras sin token → 401 vía `@ParameterizedTest`, token alterado 401, matriz de roles 403/400, logout invalida token, cambio de contraseña 204/409/400 con ADMIN y flujo de cambio obligatorio). Comando `cd backend && ./gradlew test --tests '*AutenticacionSeguridadIntegrationTest' --console=plain`: **36 tests completed, 36 failed** — causa raíz esperada `NoSuchBeanDefinitionException: No qualifying bean of type 'com.mrusedev.voleytrack.domain.PasswordHasher' available` (no existe aún el bean BCrypt ni la seguridad). Pendiente producción F3-2: starter security + adaptador BCrypt `PasswordHasher`, JWT, `UsuarioController` login/logout/cambio, handlers 401/403, protección de rutas y cambio obligatorio.
- L10 — 2026-12-27 — F3-2 cerrado: seguridad JWT/BCrypt con `BCryptPasswordHasher` y `JwtTokenService` como beans, `SecurityConfig` (`@Configuration`/`@EnableWebSecurity`, stateless, CSRF off, reglas públicas/admin/planillero, entrypoint/accessDenied JSON con Jackson 3 `JsonMapper`), `JwtAuthenticationFilter` con `Bearer `, chequeo de `tokenVersion` y must-change, `UsuarioController` login/logout/password, `GestorUsuarios` y `ApiExceptionHandler` 401; plumbing del agente: DTOs con validaciones, `CambiarContraseñaDTO.newPassword2`, comparación de confirmación corregida, imports Jackson 3 y propiedades JWT en `application.properties`. Tests: 36 casos de `AutenticacionSeguridadIntegrationTest` verdes; suite completa **390 tests verdes** (0 fallos/errores). Los tests existentes no requirieron cambios.
- L11 — 2026-12-27 — F3-2 commiteado como `c8a8661` (`feat(seguridad): autenticar con JWT y proteger escrituras`). Corte de corte de la fase registrado: la rama acumula 2 commits (26798c5 + c8a8661), 1747 líneas cambiadas por el autor desde `origin/main`, supera el corte de ~400 y mantiene la forma de entrega de PRs apilados por fase como F0–F2. Suite en ese punto: **390 tests verdes** (354 previos + 36 de `AutenticacionSeguridadIntegrationTest`).
- L12 — 2026-12-27 — F3-3 tests RED escritos (sólo test): `PlanilleroAltaIntegrationTest` con 6 casos (alta 201 con `id`/datos/`passwordTemporal` ≥12 y sin `$2` ni `password` en el cuerpo + persistencia PLANILLERO/BCrypt/must-change, 401 sin token, 403 planillero, 400 con campos blank/malformado sin persistir, 409 email duplicado admin/planillero sin duplicar fila, flujo completo de cambio obligatorio hasta operar partidos). Comando `cd backend && ./gradlew test --tests 'com.mrusedev.voleytrack.adapter.in.web.PlanilleroAltaIntegrationTest' --console=plain`: **6 tests completed, 4 failed, 2 passed** — los 401/403 ya los cubre `SecurityConfig`; los 4 fallos RED con causa raíz esperada `Status expected:<201/400/409> but was:<404>`: el endpoint `POST /api/usuarios/planilleros` no está mapeado en `UsuarioController`. Pendiente producción F3-3: `PlanilleroDTO` normalizado (`dni` String, `tel` → `telefono`), `PlanilleroCreadoDTO(id, nombre, apellido, dni, telefono, email, passwordTemporal)`, endpoint admin-only con 400/409 y clave temporal hasheada con `debeCambiarPassword=true`.
- L13 — 2026-12-27 — F3-3 cerrado: `PlanilleroDTO` normalizado y validado, `PlanilleroCreadoDTO` completo, `PasswordGenerator` (SecureRandom, 12 chars) y `GestorPlanillero`/endpoint `POST /api/usuarios/planilleros` (ADMIN) con clave temporal BCrypt, `debeCambiarPassword=true`, email único y 403/409/400/201. Ajustes del agente tras cambio de constructores: las altas `Admin(...)`/`Planillero(...)` usan `id=null` para que inserte `bigserial` (un id no nulo hacía UPDATE en Spring Data JDBC), `Planillero` nace con cambio obligatorio, y se corrigieron validación de duplicado, mensaje `"El email ya está registrado: <email>"`, retorno del id guardado y path `/planilleros`; tests adaptados (`UsuarioSesionTest`, helpers de integración, `PlanilleroAltaIntegrationTest`). Suite completa: **396 tests verdes** (390 previos + 6 de `PlanilleroAltaIntegrationTest`).
- L14 — 2026-12-27 — F3-3 commiteado como `81a4c31` (`feat(usuarios): crear planillero con clave temporal`). Límite de corte acumulado de la fase: la rama suma 3 commits (`26798c5`, `c8a8661`, `81a4c31`), 2186 líneas cambiadas por el autor desde `origin/main`, supera el corte de ~400 y mantiene la forma de entrega de PRs apilados por fase como F0–F2. Suite en ese punto: **396 tests verdes**.
- L15 — 2026-12-27 — F3-4 tests RED escritos (sólo test): `AdminBootstrapTest` (4 casos JUnit puro con fakes de repo/hasher: crea admin con hash/defaults/id null, no duplica ni modifica si ya hay ADMIN, no-op sin excepción con email/password null/blank/`"   "`, idempotente dos veces) y `AdminBootstrapIntegrationTest` (contexto con `app.admin.*` configuradas: admin creado con hash BCrypt + login 200 + segunda ejecución no duplica + `CapturedOutput` sin la clave); `application-test.properties` pasa `app.admin.email`/`app.admin.password` a blanco para no romper los demás contextos (antes `example@example.com`/`1234`, clave <8 que rompería `Password.crear`). Comando `cd backend && ./gradlew compileTestJava --console=plain`: **BUILD FAILED — 7 errores de compilación esperados** — `AdminBootstrap` está vacío: 4× `constructor AdminBootstrap in class AdminBootstrap cannot be applied to given types; required: no arguments` (`AdminBootstrapTest.java:41/70/97/112`) y 3× `cannot find symbol: method inicializar()` (`AdminBootstrapTest.java:115/119`, `AdminBootstrapIntegrationTest.java:87`). Pendiente producción F3-4: `AdminBootstrap` `@Component`/`ApplicationRunner` con constructor `(UsuarioRepositoryPort, PasswordHasher, @Value email, @Value password)` y `inicializar()` según contrato, y defaults `app.admin.*` en `application.properties`.
- L16 — 2026-12-27 — F3-4 cerrado: `AdminBootstrap` implementado como `@Component`/`ApplicationRunner` con constructor `(UsuarioRepositoryPort, PasswordHasher, app.admin.email, app.admin.password)` y `inicializar()` idempotente (no-op si faltan props o ya existe ADMIN; crea `Admin("Admin","VoleyTrack", email, Password.crear(password, hasher), null)` con hash BCrypt e id null para bigserial; sin loguear la clave); defaults `app.admin.email/password` en `application.properties` y blanks en `application-test.properties`. Tests `AdminBootstrapTest` (4) + `AdminBootstrapIntegrationTest` (1) verdes; suite completa **401 tests verdes** (0 fallos/errores).
- L17 — 2026-12-27 — F3-5/Fase 3 cerrada: docs sincronizadas (`VoleyTrack.md` RF-15/17/18 Implementado backend y RF-16/19 fuera del MVP con RNF-03/04 cubiertos, `MVP.md` Fase 3 M3.1..M3.6 tildada y preguntas pendientes resueltas, `AGENTS.md`/`README.md`/`ARCHITECTURE.md`/`ENVIRONMENT.md`/`TECHNICAL_DEBT.md` con Spring Security/JWT/BCrypt, `V5` y bootstrap de admin). Suite: **401 tests verdes** (354 base + 36 auth + 6 planillero + 5 bootstrap). Commits de la fase: `26798c5` (F3-1), `c8a8661` (F3-2), `81a4c31` (F3-3), `8ef8da6` (F3-4) + commit de cierre de docs. Corte acumulado: 4 commits / 2508 líneas cambiadas por el autor desde `origin/main`, supera el corte de ~400 y mantiene la forma de entrega de PRs apilados por fase como F0–F2; PR `feat/fase-3-autenticacion` → `main` listo para abrir con issue #137. Los issues #118–#122 quedan abiertos como follow-ups fuera de F3.
