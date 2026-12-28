package com.mrusedev.voleytrack.adapter.in.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mrusedev.voleytrack.application.port.out.UsuarioRepositoryPort;
import com.mrusedev.voleytrack.domain.Admin;
import com.mrusedev.voleytrack.domain.PasswordHasher;
import com.mrusedev.voleytrack.domain.RolUsuario;
import com.mrusedev.voleytrack.domain.Usuario;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * RED (F3-4): bootstrap del primer admin en un contexto Spring real, con
 * {@code app.admin.*} configuradas por properties. El contexto arranca el
 * {@code AdminBootstrap} (ApplicationRunner) y este test verifica el admin
 * sembrado en H2, el login con esas credenciales, la idempotencia de una
 * segunda ejecución y que la contraseña nunca aparece en los logs.
 */
@SpringBootTest(properties = {
        "app.admin.email=bootstrap.f34@example.com",
        "app.admin.password=ClaveBootstrap123",
        "app.jwt.secret=test-jwt-secret-key-para-autenticacion-32bytes",
        "app.jwt.expiration-minutes=60",
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
@ExtendWith(OutputCaptureExtension.class)
class AdminBootstrapIntegrationTest {

    private static final String EMAIL_ADMIN = "bootstrap.f34@example.com";
    private static final String CLAVE_ADMIN = "ClaveBootstrap123";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioRepositoryPort usuarioRepo;

    @Autowired
    private PasswordHasher passwordHasher;

    @Autowired
    private AdminBootstrap adminBootstrap;

    @Test
    void contextoConPropiedadesCreaAdminHasheadoYPermiteLogin(CapturedOutput output) throws Exception {
        // ── El arranque del contexto aprovisionó el admin ──────────────────
        Usuario admin = usuarioRepo.buscarPorEmail(EMAIL_ADMIN).orElseThrow();
        assertThat(admin).isInstanceOf(Admin.class);
        assertThat(admin.getRol()).isEqualTo(RolUsuario.ADMIN);
        String hash = admin.getPassword().hash();
        assertThat(hash).startsWith("$2");
        assertThat(hash).isNotEqualTo(CLAVE_ADMIN);
        assertThat(admin.getPassword().verificar(CLAVE_ADMIN, passwordHasher)).isTrue();
        assertThat(admin.getPassword().verificar("ClaveEquivocada999", passwordHasher)).isFalse();
        assertThat(admin.isDebeCambiarPassword()).isFalse();
        assertThat(admin.getTokenVersion()).isZero();

        // ── Login con las credenciales configuradas ────────────────────────
        MvcResult login = mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL_ADMIN + "\",\"password\":\"" + CLAVE_ADMIN + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jwt").isNotEmpty())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false))
                .andReturn();
        String cuerpo = login.getResponse().getContentAsString();
        assertThat(cuerpo).doesNotContain("$2");
        assertThat(cuerpo).doesNotContain(CLAVE_ADMIN);

        // ── Segunda ejecución: idempotente, no duplica ni modifica ─────────
        adminBootstrap.inicializar();
        long adminsConEseEmail = usuarioRepo.buscarTodos().stream()
                .filter(u -> EMAIL_ADMIN.equals(u.getEmail()))
                .count();
        assertThat(adminsConEseEmail).isEqualTo(1);

        mockMvc.perform(post("/api/usuarios/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + EMAIL_ADMIN + "\",\"password\":\"" + CLAVE_ADMIN + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jwt").isNotEmpty());

        // ── Ningún log contiene la contraseña en claro ─────────────────────
        assertThat(output.getAll()).doesNotContain(CLAVE_ADMIN);
    }
}
