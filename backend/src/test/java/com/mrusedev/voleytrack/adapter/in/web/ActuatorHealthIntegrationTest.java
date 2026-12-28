package com.mrusedev.voleytrack.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * F5-1 (S2, deuda #4): {@code GET /actuator/health} es público (sin token) y
 * responde {@code {"status":"UP"}} sin detalles de componentes; el resto de
 * los endpoints de Actuator no queda expuesto ni accesible (denyAll).
 */
@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
class ActuatorHealthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void healthEsPublicoYDevuelveUpSinToken() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void healthNoExponeDetallesDeComponentes() throws Exception {
        MvcResult resultado = mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andReturn();

        String cuerpo = resultado.getResponse().getContentAsString();
        // show-details=never: sólo el estado agregado, sin indicadores (db, etc.).
        assertThat(JsonPath.<String>read(cuerpo, "$.status")).isEqualTo("UP");
        assertThat(cuerpo).doesNotContain("jdbc", "h2:mem", "sa", "secret");
    }

    @Test
    void otrosEndpointsDeActuatorNoEstanExpuestosNiAccesibles() throws Exception {
        // No expuestos (include=health) y sin permiso: denyAll con pedido
        // anónimo → 401 vía entry point (traducción estándar de Spring Security).
        mockMvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/beans")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/configprops")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/loggers")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/mappings")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/metrics")).andExpect(status().isUnauthorized());

        // Página de descubrimiento y POST sobre health → denyAll también.
        mockMvc.perform(get("/actuator")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/actuator/health")).andExpect(status().isUnauthorized());
    }

    @Test
    void lasRespuestasDenegadasNoFiltranInformacionSensible() throws Exception {
        MvcResult resultado = mockMvc.perform(get("/actuator/env"))
                .andExpect(status().isUnauthorized())
                .andReturn();

        String cuerpo = resultado.getResponse().getContentAsString();
        assertThat(cuerpo).doesNotContain("jdbc", "secret", "password", "datasource");
    }
}
