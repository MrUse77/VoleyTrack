package com.mrusedev.voleytrack.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.Password;
import com.mrusedev.voleytrack.domain.PasswordHasher;
import com.mrusedev.voleytrack.domain.Planillero;
import com.mrusedev.voleytrack.domain.Usuario;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * RED (F3-2, S2–S5): contrato HTTP de autenticación/seguridad — login/logout/cambio
 * de contraseña, BCrypt, protección de rutas de escritura con JWT Bearer, matriz de
 * roles y flujo de cambio obligatorio. Los usuarios se siembran por
 * {@link UsuarioRepositoryPort} + {@link PasswordHasher} (BCrypt en producción);
 * cada método usa emails únicos porque el esquema H2 se comparte entre tests.
 */
@SpringBootTest(properties = {
        // Vacías para que el bootstrap futuro (F3-4) no aprovisione admin extra.
        "app.admin.email=",
        "app.admin.password=",
        "app.jwt.secret=test-jwt-secret-key-para-autenticacion-32bytes",
        "app.jwt.expiration-minutes=60",
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class AutenticacionSeguridadIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioRepositoryPort usuarioRepo;

    @Autowired
    private PasswordHasher passwordHasher;

    // ── Login (RF-17) ──────────────────────────────────────────────────────

    @Test
    void loginConCredencialesValidasDevuelve200ConJwtYFlagFalse() throws Exception {
        String email = emailUnico("admin.login");
        sembrarAdmin(email, "ClaveSegura123");

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "ClaveSegura123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jwt").isNotEmpty())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));
    }

    @Test
    void loginConEmailInexistenteOPasswordIncorrectaDevuelve401CredencialesIncorrectas() throws Exception {
        sembrarAdmin(emailUnico("admin.login401"), "ClaveSegura123");

        // Email inexistente
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin("nadie." + UUID.randomUUID() + "@example.com", "ClaveSegura123")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("Credenciales incorrectas"));

        // Email existente con contraseña incorrecta
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin("nadie." + UUID.randomUUID() + "@example.com", "OtraClave456")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("Credenciales incorrectas"));
    }

    @Test
    void loginConCamposInvalidosDevuelve400() throws Exception {
        // Contraseña vacía
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(emailUnico("admin.login400"), "")))
                .andExpect(status().isBadRequest());

        // Email malformado
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin("no-es-un-email", "ClaveSegura123")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void loginNoExponePasswordNiHash() throws Exception {
        String email = emailUnico("admin.loginseguro");
        sembrarAdmin(email, "ClaveSegura123");

        MvcResult resultado = mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "ClaveSegura123")))
                .andExpect(status().isOk())
                .andReturn();
        String cuerpo = resultado.getResponse().getContentAsString();

        assertThat(cuerpo).doesNotContain("ClaveSegura123");
        assertThat(cuerpo).doesNotContain("$2");
        assertThat(cuerpo).doesNotContain("hash");
    }

    // ── S4: contraseñas hasheadas con BCrypt ───────────────────────────────

    @Test
    void passwordSeAlmacenaHasheadaConBcryptYVerifica() {
        String email = emailUnico("admin.bcrypt");
        String clave = "ClaveSegura123";
        sembrarAdmin(email, clave);

        Usuario guardado = usuarioRepo.buscarPorEmail(email).orElseThrow();
        String hash = guardado.getPassword().hash();

        assertThat(hash).isNotEqualTo(clave);
        assertThat(hash).startsWith("$2");
        assertThat(guardado.getPassword().verificar(clave, passwordHasher)).isTrue();
        assertThat(guardado.getPassword().verificar("OtraClave456", passwordHasher)).isFalse();
    }

    // ── Rutas públicas sin token (S5) ─────────────────────────────────────

    @Test
    void lecturasPublicasSinTokenResponden200() throws Exception {
        mockMvc.perform(get("/api/equipos")).andExpect(status().isOk());
        mockMvc.perform(get("/api/jugadores")).andExpect(status().isOk());
        mockMvc.perform(get("/api/partidos")).andExpect(status().isOk());
    }

    @Test
    void pizarraYEstadisticasSinTokenDePartidoInexistenteResponden404() throws Exception {
        String partidoInexistente = UUID.randomUUID().toString();

        mockMvc.perform(get("/api/partidos/{partidoId}/pizarra", partidoInexistente))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/partidos/{partidoId}/estadisticas", partidoInexistente))
                .andExpect(status().isNotFound());
    }

    // ── Escrituras protegidas: sin token → 401 ────────────────────────────

    private record RutaProtegida(String descripcion, String metodo, String url, String cuerpo) {
    }

    static Stream<RutaProtegida> rutasProtegidas() {
        String equipoId = UUID.randomUUID().toString();
        String jugadorId = UUID.randomUUID().toString();
        String partidoId = UUID.randomUUID().toString();
        String setId = UUID.randomUUID().toString();
        return Stream.of(
                new RutaProtegida("POST /api/equipos", "POST", "/api/equipos",
                        "{\"nombre\":\"Club Rojo\",\"directorTecnico\":\"DT Rojo\"}"),
                new RutaProtegida("PUT /api/equipos/{id}", "PUT", "/api/equipos/" + equipoId,
                        "{\"nombre\":\"Club Rojo\",\"directorTecnico\":\"DT Rojo\"}"),
                new RutaProtegida("DELETE /api/equipos/{id}", "DELETE", "/api/equipos/" + equipoId, ""),
                new RutaProtegida("POST /api/equipos/{id}/jugadores", "POST",
                        "/api/equipos/" + equipoId + "/jugadores",
                        "{\"jugadorId\":\"" + jugadorId + "\",\"dorsal\":10}"),
                new RutaProtegida("PUT /api/equipos/{id}/jugadores/{jugadorId}", "PUT",
                        "/api/equipos/" + equipoId + "/jugadores/" + jugadorId,
                        "{\"dorsal\":11,\"posicion\":\"ARMADOR\"}"),
                new RutaProtegida("DELETE /api/equipos/{id}/jugadores/{jugadorId}", "DELETE",
                        "/api/equipos/" + equipoId + "/jugadores/" + jugadorId, ""),
                new RutaProtegida("POST /api/jugadores", "POST", "/api/jugadores",
                        "{\"nombre\":\"Nico\",\"apellido\":\"Nuevo\",\"fechaNacimiento\":\"2001-08-20\"}"),
                new RutaProtegida("PUT /api/jugadores/{id}", "PUT", "/api/jugadores/" + jugadorId,
                        "{\"nombre\":\"Nico\",\"apellido\":\"Editado\",\"fechaNacimiento\":\"2001-08-20\"}"),
                new RutaProtegida("DELETE /api/jugadores/{id}", "DELETE", "/api/jugadores/" + jugadorId, ""),
                new RutaProtegida("POST /api/partidos", "POST", "/api/partidos",
                        "{\"equipoLocalId\":\"" + UUID.randomUUID() + "\",\"equipoVisitanteId\":\""
                                + UUID.randomUUID() + "\",\"fechaHora\":\"2026-12-30T18:00:00\"}"),
                new RutaProtegida("POST /api/partidos/{id}/confirmar-punto", "POST",
                        "/api/partidos/" + partidoId + "/confirmar-punto",
                        "{\"lado\":\"LOCAL\",\"tipoFundamento\":\"ATAQUE\"}"),
                new RutaProtegida("POST /api/partidos/{id}/sets", "POST",
                        "/api/partidos/" + partidoId + "/sets", ""),
                new RutaProtegida("PUT /api/partidos/{id}/sets/{setId}/alineacion", "PUT",
                        "/api/partidos/" + partidoId + "/sets/" + setId + "/alineacion",
                        "{\"equipoId\":\"" + UUID.randomUUID() + "\",\"jugadorIds\":[]}"),
                new RutaProtegida("POST /api/partidos/{id}/sets/{setId}/saque-inicial", "POST",
                        "/api/partidos/" + partidoId + "/sets/" + setId + "/saque-inicial",
                        "{\"equipoId\":\"" + UUID.randomUUID() + "\"}"),
                new RutaProtegida("POST /api/partidos/{id}/inicio", "POST",
                        "/api/partidos/" + partidoId + "/inicio",
                        "{\"setId\":\"" + setId + "\"}"),
                new RutaProtegida("POST /api/partidos/{id}/sets/{setId}/sustituciones", "POST",
                        "/api/partidos/" + partidoId + "/sets/" + setId + "/sustituciones",
                        "{\"equipoId\":\"" + UUID.randomUUID() + "\",\"saleId\":\"" + UUID.randomUUID()
                                + "\",\"entraId\":\"" + UUID.randomUUID() + "\",\"tipo\":\"REGULAR\"}"),
                new RutaProtegida("POST /api/usuarios/logout", "POST", "/api/usuarios/logout", ""),
                new RutaProtegida("PUT /api/usuarios/password", "PUT", "/api/usuarios/password",
                        "{\"oldPassword\":\"ClaveSegura123\",\"newPassword\":\"NuevaClave123\","
                                + "\"newPassword2\":\"NuevaClave123\"}"),
                new RutaProtegida("POST /api/usuarios/planilleros", "POST", "/api/usuarios/planilleros",
                        "{\"nombre\":\"Leo\",\"apellido\":\"Planillero\",\"dni\":\"30111223\","
                                + "\"telefono\":\"1155550000\",\"email\":\""
                                + "planillero.alta." + UUID.randomUUID() + "@example.com\"}"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("rutasProtegidas")
    void escriturasSinTokenResponden401NoAutenticado(RutaProtegida ruta) throws Exception {
        performar(ruta)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("No autenticado"));
    }

    @Test
    void tokenAlteradoResponde401NoAutenticado() throws Exception {
        String email = emailUnico("admin.tamper");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt + "x"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("No autenticado"));
    }

    // ── Matriz de roles ────────────────────────────────────────────────────

    @Test
    void planilleroRecibe403AccesoDenegadoEnRutasDeAdmin() throws Exception {
        String email = emailUnico("planillero.roles");
        sembrarPlanillero(email, "ClaveSegura123", false);
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(post("/api/equipos")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Club Rojo\",\"directorTecnico\":\"DT Rojo\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Acceso denegado"));

        mockMvc.perform(post("/api/jugadores")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Nico\",\"apellido\":\"Nuevo\",\"fechaNacimiento\":\"2001-08-20\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Acceso denegado"));

        mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Leo\",\"apellido\":\"Otro\",\"dni\":\"30111224\","
                                + "\"telefono\":\"1155550001\",\"email\":\"" + emailUnico("planillero.otro")
                                + "\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Acceso denegado"));
    }

    @Test
    void adminYPlanilleroAlcanzanRutasCompartidasDePartidos() throws Exception {
        String adminEmail = emailUnico("admin.partidos");
        String planilleroEmail = emailUnico("planillero.partidos");
        sembrarAdmin(adminEmail, "ClaveSegura123");
        sembrarPlanillero(planilleroEmail, "ClaveSegura123", false);
        String jwtAdmin = jwtDe(adminEmail, "ClaveSegura123");
        String jwtPlanillero = jwtDe(planilleroEmail, "ClaveSegura123");

        // Body vacío → 400 de validación, es decir la autenticación pasó.
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwtAdmin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwtPlanillero))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isBadRequest());
    }

    // ── Logout (RF-17, CU-03) ──────────────────────────────────────────────

    @Test
    void logoutInvalidaElToken() throws Exception {
        String email = emailUnico("admin.logout");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(post("/api/usuarios/logout").with(bearer(jwt)))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensaje").value("No autenticado"));
    }

    // ── Cambio de contraseña (RF-18) ──────────────────────────────────────

    @Test
    void cambiarPasswordInvalidaTokenYPermiteLoginConLaNueva() throws Exception {
        String email = emailUnico("planillero.cambio");
        sembrarPlanillero(email, "ClaveSegura123", false);
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("ClaveSegura123", "NuevaClave123", "NuevaClave123")))
                .andExpect(status().isNoContent());

        // El token usado queda inválido.
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isUnauthorized());

        // Login con la clave vieja → 401; con la nueva → 200 sin cambio pendiente.
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "ClaveSegura123")))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "NuevaClave123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));
    }

    @Test
    void cambiarPasswordConActualIncorrectaDevuelve409() throws Exception {
        String email = emailUnico("admin.cambio409");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("ActualMala999", "NuevaClave123", "NuevaClave123")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.mensaje").value("La contraseña actual es incorrecta"));
    }

    @Test
    void cambiarPasswordConConfirmacionDistintaDevuelve409() throws Exception {
        String email = emailUnico("admin.cambio409b");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("ClaveSegura123", "NuevaClave123", "Distinta999")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.mensaje").value("La contraseña nueva no coincide con la confirmación"));
    }

    @Test
    void cambiarPasswordConNuevaCortaDevuelve400() throws Exception {
        String email = emailUnico("admin.cambio400");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("ClaveSegura123", "corta12", "corta12")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminTambienPuedeCambiarSuPassword() throws Exception {
        String email = emailUnico("admin.cambio.ok");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("ClaveSegura123", "NuevaClave123", "NuevaClave123")))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "ClaveSegura123")))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "NuevaClave123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));
    }

    // ── S6: flujo de cambio obligatorio ───────────────────────────────────

    @Test
    void usuarioConCambioObligatorioSoloPuedeCambiarPasswordOHacerLogout() throws Exception {
        String email = emailUnico("planillero.debe");
        sembrarPlanillero(email, "Temporal123", true);

        // Login permitido con flag true.
        String jwt = jwtConFlag(email, "Temporal123", true);

        // Mutación protegida → 403 "Debe cambiar la contraseña".
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Debe cambiar la contraseña"));

        // Logout permitido con cambio pendiente.
        mockMvc.perform(post("/api/usuarios/logout").with(bearer(jwt)))
                .andExpect(status().isNoContent());

        // Tras re-loguear, el cambio de contraseña está permitido y limpia el flag.
        String jwt2 = jwtDe(email, "Temporal123");
        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwt2))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio("Temporal123", "NuevaClave123", "NuevaClave123")))
                .andExpect(status().isNoContent());

        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt2))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, "NuevaClave123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));

        // Ya sin cambio pendiente, la mutación compartida llega al controller (400).
        String jwt3 = jwtDe(email, "NuevaClave123");
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwt3))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isBadRequest());
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    private String emailUnico(String prefijo) {
        return prefijo + "." + UUID.randomUUID() + "@example.com";
    }

    private Usuario sembrarAdmin(String email, String clave) {
        return usuarioRepo.guardar(new Admin(null, "Ana", "Admin", email,
                Password.crear(clave, passwordHasher), "30111222"));
    }

    private Usuario sembrarPlanillero(String email, String clave, boolean debeCambiar) {
        return usuarioRepo.guardar(new Planillero(null, "Leo", "Planillero", email,
                Password.crear(clave, passwordHasher), "30111223", "1155550000", 0, debeCambiar));
    }

    private static String cuerpoLogin(String email, String password) {
        return "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
    }

    private static String cuerpoCambio(String oldPassword, String newPassword, String newPassword2) {
        return "{\"oldPassword\":\"%s\",\"newPassword\":\"%s\",\"newPassword2\":\"%s\"}"
                .formatted(oldPassword, newPassword, newPassword2);
    }

    private String jwtDe(String email, String clave) throws Exception {
        MvcResult resultado = mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, clave)))
                .andExpect(status().isOk())
                .andReturn();
        return campo(resultado, "jwt");
    }

    private String jwtConFlag(String email, String clave, boolean debeCambiar) throws Exception {
        MvcResult resultado = mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(email, clave)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(debeCambiar))
                .andReturn();
        return campo(resultado, "jwt");
    }

    private static RequestPostProcessor bearer(String jwt) {
        return request -> {
            request.addHeader("Authorization", "Bearer " + jwt);
            return request;
        };
    }

    private ResultActions performar(RutaProtegida ruta) throws Exception {
        return switch (ruta.metodo()) {
            case "POST" -> mockMvc.perform(post(ruta.url())
                    .contentType(MediaType.APPLICATION_JSON).content(ruta.cuerpo()));
            case "PUT" -> mockMvc.perform(put(ruta.url())
                    .contentType(MediaType.APPLICATION_JSON).content(ruta.cuerpo()));
            case "DELETE" -> mockMvc.perform(delete(ruta.url()));
            default -> throw new IllegalArgumentException("Método no soportado: " + ruta.metodo());
        };
    }

    private String campo(MvcResult result, String nombre) {
        String body;
        try {
            body = result.getResponse().getContentAsString();
        } catch (java.io.UnsupportedEncodingException e) {
            throw new IllegalStateException("Respuesta sin charset conocido", e);
        }
        Object valor = JsonPath.read(body, "$." + nombre);
        assertThat(valor)
                .as("La respuesta debe exponer '%s': %s", nombre, body)
                .isNotNull();
        return String.valueOf(valor);
    }
}
