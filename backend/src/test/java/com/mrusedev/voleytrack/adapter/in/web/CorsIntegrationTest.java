package com.mrusedev.voleytrack.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * F5-1 (S3): CORS explícito por orígenes (F5-1 S3 + decisión 4). El preflight
 * OPTIONS se resuelve en el CorsFilter antes de la autorización (no 401, no
 * denyAll); las peticiones reales cross-origin permitidas reciben los headers
 * CORS; los orígenes no permitidos se rechazan (403, sin Allow-Origin).
 */
@SpringBootTest(properties = {
        "app.cors.allowed-origins=https://frontend.test,http://localhost:5173",
        // Vacías para que el bootstrap no aprovisione admin en este contexto.
        "app.admin.email=",
        "app.admin.password=",
        "app.jwt.secret=test-jwt-secret-key-para-cors-32bytes",
        "app.jwt.expiration-minutes=60",
})
@ActiveProfiles("test")
@AutoConfigureMockMvc
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class CorsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    // ── Preflight (OPTIONS) ────────────────────────────────────────────────

    @Test
    void preflightDeOrigenPermitidoResponde200ConHeadersCorsSinToken() throws Exception {
        mockMvc.perform(options("/api/partidos")
                        .header(HttpHeaders.ORIGIN, "https://frontend.test")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://frontend.test"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, "GET,POST,PUT,DELETE,OPTIONS"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_MAX_AGE, "3600"));
    }

    @Test
    void preflightConHeaderAuthorizationPermitidoAceptaHeadersSolicitados() throws Exception {
        mockMvc.perform(options("/api/partidos")
                        .header(HttpHeaders.ORIGIN, "https://frontend.test")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://frontend.test"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, "Authorization"));
    }

    @Test
    void preflightDeOrigenNoPermitidoSeRechazaCon403YSinAllowOrigin() throws Exception {
        mockMvc.perform(options("/api/partidos")
                        .header(HttpHeaders.ORIGIN, "https://malicioso.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    // ── Petición real (GET) ────────────────────────────────────────────────

    @Test
    void getRealDeOrigenPermitidoIncluyeAllowOriginYExponeLocation() throws Exception {
        mockMvc.perform(get("/api/partidos")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, "Location"));
    }

    @Test
    void getRealDeOrigenNoPermitidoSeRechazaCon403YSinAllowOrigin() throws Exception {
        mockMvc.perform(get("/api/partidos")
                        .header(HttpHeaders.ORIGIN, "https://malicioso.example"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void getRealSinOriginNoPasaPorCorsYFuncionaIgual() throws Exception {
        // Same-origin / sin Origin: CORS no interviene, respuesta normal.
        MvcResult resultado = mockMvc.perform(get("/api/partidos"))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(resultado.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN)).isNull();
    }
}
