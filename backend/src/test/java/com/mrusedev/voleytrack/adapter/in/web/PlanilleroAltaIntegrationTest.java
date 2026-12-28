package com.mrusedev.voleytrack.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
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
import com.mrusedev.voleytrack.domain.RolUsuario;
import com.mrusedev.voleytrack.domain.Usuario;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * RED (F3-3, S1/S4/S6): contrato HTTP del alta de planillero con clave temporal y
 * cambio obligatorio — `POST /api/usuarios/planilleros` (solo ADMIN), `PlanilleroDTO`
 * normalizado y `PlanilleroCreadoDTO` con `passwordTemporal` expuesta una única vez.
 * Los usuarios se siembran por {@link UsuarioRepositoryPort} + {@link PasswordHasher}
 * (BCrypt en producción); cada método usa emails únicos porque el esquema H2 se
 * comparte entre tests.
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
class PlanilleroAltaIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioRepositoryPort usuarioRepo;

    @Autowired
    private PasswordHasher passwordHasher;

    // ── S1/S4: alta con token admin → 201 con datos y passwordTemporal ────

    @Test
    void altaConTokenAdminDevuelve201ConDatosYPasswordTemporal() throws Exception {
        String email = emailUnico("admin.alta");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");
        String emailPlanillero = emailUnico("planillero.alta");

        MvcResult resultado = mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Planillero", "30111223", "1155550000",
                                emailPlanillero)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.nombre").value("Leo"))
                .andExpect(jsonPath("$.apellido").value("Planillero"))
                .andExpect(jsonPath("$.dni").value("30111223"))
                .andExpect(jsonPath("$.telefono").value("1155550000"))
                .andExpect(jsonPath("$.email").value(emailPlanillero))
                .andExpect(jsonPath("$.passwordTemporal").isNotEmpty())
                .andReturn();

        String cuerpo = resultado.getResponse().getContentAsString();
        String passwordTemporal = JsonPath.read(cuerpo, "$.passwordTemporal");

        // La clave temporal es la única vez que se expone una clave en claro (S6).
        assertThat(cuerpo).doesNotContain("$2");
        assertThat(cuerpo).doesNotContain("\"password\":");
        assertThat(passwordTemporal.length()).isGreaterThanOrEqualTo(12);

        // Persistencia: rol PLANILLERO, cambio obligatorio y hash BCrypt (S4).
        Usuario guardado = usuarioRepo.buscarPorEmail(emailPlanillero).orElseThrow();
        assertThat(guardado.getRol()).isEqualTo(RolUsuario.PLANILLERO);
        assertThat(guardado.isDebeCambiarPassword()).isTrue();
        String hash = guardado.getPassword().hash();
        assertThat(hash).isNotEqualTo(passwordTemporal);
        assertThat(hash).startsWith("$2");
        assertThat(guardado.getPassword().verificar(passwordTemporal, passwordHasher)).isTrue();
        assertThat(guardado.getPassword().verificar("OtraClave456", passwordHasher)).isFalse();
    }

    // ── S5: protección de la ruta de alta ─────────────────────────────────

    @Test
    void altaSinTokenDevuelve401NoAutenticado() throws Exception {
        mockMvc.perform(post("/api/usuarios/planilleros")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Planillero", "30111223", "1155550000",
                                emailUnico("planillero.sinToken"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("No autenticado"));
    }

    @Test
    void altaConTokenPlanilleroDevuelve403AccesoDenegado() throws Exception {
        String email = emailUnico("planillero.alta403");
        sembrarPlanillero(email, "ClaveSegura123", false);
        String jwt = jwtDe(email, "ClaveSegura123");

        mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Otro", "30111224", "1155550001",
                                emailUnico("planillero.alta403.objetivo"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Acceso denegado"));
    }

    // ── S1: validaciones de entrada ───────────────────────────────────────

    @Test
    void altaConCamposBlankDevuelve400YPersisteNada() throws Exception {
        String email = emailUnico("admin.alta400");
        sembrarAdmin(email, "ClaveSegura123");
        String jwt = jwtDe(email, "ClaveSegura123");

        int usuariosAntes = usuarioRepo.buscarTodos().size();
        List<String> cuerposInvalidos = List.of(
                // nombre blank
                cuerpoAlta("", "Planillero", "30111223", "1155550000", emailUnico("p.v1")),
                // apellido blank
                cuerpoAlta("Leo", "", "30111223", "1155550000", emailUnico("p.v2")),
                // dni blank
                cuerpoAlta("Leo", "Planillero", "", "1155550000", emailUnico("p.v3")),
                // telefono blank
                cuerpoAlta("Leo", "Planillero", "30111223", "", emailUnico("p.v4")),
                // email blank
                cuerpoAlta("Leo", "Planillero", "30111223", "1155550000", ""),
                // email malformado
                cuerpoAlta("Leo", "Planillero", "30111223", "1155550000", "no-es-un-email"));

        for (String cuerpo : cuerposInvalidos) {
            mockMvc.perform(post("/api/usuarios/planilleros")
                            .with(bearer(jwt))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(cuerpo))
                    .andExpect(status().isBadRequest());
        }

        // Ningún usuario fue persistido por los intentos inválidos.
        assertThat(usuarioRepo.buscarTodos().size()).isEqualTo(usuariosAntes);
    }

    // ── S1: email duplicado → 409 ─────────────────────────────────────────

    @Test
    void altaConEmailDuplicadoDevuelve409YPersisteNada() throws Exception {
        String emailAdmin = emailUnico("admin.alta409");
        sembrarAdmin(emailAdmin, "ClaveSegura123");
        String emailPlanilleroExistente = emailUnico("planillero.dup");
        sembrarPlanillero(emailPlanilleroExistente, "ClaveSegura123", false);
        String jwt = jwtDe(emailAdmin, "ClaveSegura123");
        int usuariosAntes = usuarioRepo.buscarTodos().size();

        // Duplicado contra un admin existente.
        mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Planillero", "30111223", "1155550000",
                                emailAdmin)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.mensaje")
                        .value("El email ya está registrado: " + emailAdmin));

        // Duplicado contra un planillero existente.
        mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwt))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Planillero", "30111223", "1155550000",
                                emailPlanilleroExistente)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.mensaje")
                        .value("El email ya está registrado: " + emailPlanilleroExistente));

        // No se duplicó ninguna fila.
        assertThat(usuarioRepo.buscarTodos().size()).isEqualTo(usuariosAntes);
    }

    // ── S6: flujo de cambio obligatorio tras el alta ──────────────────────

    @Test
    void planilleroCreadoDebeCambiarPasswordAntesDeOperar() throws Exception {
        String emailAdmin = emailUnico("admin.flujo");
        sembrarAdmin(emailAdmin, "ClaveSegura123");
        String jwtAdmin = jwtDe(emailAdmin, "ClaveSegura123");
        String emailPlanillero = emailUnico("planillero.flujo");

        MvcResult resultado = mockMvc.perform(post("/api/usuarios/planilleros")
                        .with(bearer(jwtAdmin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoAlta("Leo", "Planillero", "30111223", "1155550000",
                                emailPlanillero)))
                .andExpect(status().isCreated())
                .andReturn();
        String passwordTemporal = JsonPath.read(
                resultado.getResponse().getContentAsString(), "$.passwordTemporal");

        // Login con la clave temporal → 200 con cambio obligatorio.
        String jwtTemporal = jwtConFlag(emailPlanillero, passwordTemporal, true);

        // Mutación compartida → 403 "Debe cambiar la contraseña".
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwtTemporal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.mensaje").value("Debe cambiar la contraseña"));

        // Cambio de contraseña con la temporal como actual → 204.
        mockMvc.perform(put("/api/usuarios/password")
                        .with(bearer(jwtTemporal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoCambio(passwordTemporal, "NuevaClave123", "NuevaClave123")))
                .andExpect(status().isNoContent());

        // El token usado queda inválido.
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwtTemporal))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isUnauthorized());

        // La clave temporal ya no sirve para login.
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(emailPlanillero, passwordTemporal)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.mensaje").value("Credenciales incorrectas"));

        // Login con la nueva clave → 200 sin cambio pendiente.
        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoLogin(emailPlanillero, "NuevaClave123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));

        // Ya sin cambio pendiente, la mutación compartida llega al controller (400).
        String jwtNuevo = jwtDe(emailPlanillero, "NuevaClave123");
        mockMvc.perform(post("/api/partidos")
                        .with(bearer(jwtNuevo))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(""))
                .andExpect(status().isBadRequest());
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    private String emailUnico(String prefijo) {
        return prefijo + "." + UUID.randomUUID() + "@example.com";
    }

    private Usuario sembrarAdmin(String email, String clave) {
        return usuarioRepo.guardar(new Admin("Ana", "Admin", email,
                Password.crear(clave, passwordHasher), "30111222"));
    }

    private Usuario sembrarPlanillero(String email, String clave, boolean debeCambiar) {
        return usuarioRepo.guardar(new Planillero(null, "Leo", "Planillero", email,
                Password.crear(clave, passwordHasher), "30111223", "1155550000", 0, debeCambiar));
    }

    private static String cuerpoAlta(String nombre, String apellido, String dni,
            String telefono, String email) {
        return "{\"nombre\":\"%s\",\"apellido\":\"%s\",\"dni\":\"%s\",\"telefono\":\"%s\",\"email\":\"%s\"}"
                .formatted(nombre, apellido, dni, telefono, email);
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
