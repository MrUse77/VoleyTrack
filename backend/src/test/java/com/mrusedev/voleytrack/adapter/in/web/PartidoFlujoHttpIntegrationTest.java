package com.mrusedev.voleytrack.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * Smoke del golden path de backend por HTTP (F1-8): crear partido → crear set →
 * iniciar → anotar punto → sustitución regular. Sembrado por repositorios/puertos
 * con UUIDs conocidos; el flujo se ejecuta con MockMvc contra el contexto completo.
 */
@SpringBootTest
@ActiveProfiles("test")
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class PartidoFlujoHttpIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private EquipoRepositoryPort equipoRepo;

    @Autowired
    private JugadorRepositoryPort jugadorRepo;

    @Autowired
    private PlantelRepositoryPort plantelRepo;

    private MockMvc mockMvc;

    private UUID equipoLocalId;
    private UUID equipoVisitanteId;
    private UUID jugadorSaleId;
    private UUID jugadorEntraId;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();

        Equipo local = equipoRepo.guardar(
                new Equipo(UUID.randomUUID(), "Club Local HTTP", "DT Local"));
        Equipo visitante = equipoRepo.guardar(
                new Equipo(UUID.randomUUID(), "Club Visitante HTTP", "DT Visitante"));
        equipoLocalId = local.getId();
        equipoVisitanteId = visitante.getId();

        Jugador sale = jugadorRepo.guardar(
                new Jugador(UUID.randomUUID(), "Bruno", "Sale", LocalDate.of(1999, 5, 10)));
        Jugador entra = jugadorRepo.guardar(
                new Jugador(UUID.randomUUID(), "Nico", "Entra", LocalDate.of(2001, 8, 20)));
        jugadorSaleId = sale.getId();
        jugadorEntraId = entra.getId();

        // Ambos jugadores en el plantel activo del equipo local; ninguno líbero
        // para que la sustitución sea REGULAR.
        plantelRepo.asignar(equipoLocalId, jugadorSaleId, 10, Posicion.PUNTA_RECEPTOR);
        plantelRepo.asignar(equipoLocalId, jugadorEntraId, 14, Posicion.ARMADOR);
    }

    @Test
    void goldenPathCrearIniciarAnotarYSustituirPorHttp() throws Exception {
        // ── 1. Crear partido: 201 + Location + PROGRAMADO ──
        MvcResult crearResult = mockMvc
                .perform(post("/api/partidos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"equipoLocalId":"%s","equipoVisitanteId":"%s",
                                 "fechaHora":"2026-12-30T18:00:00"}
                                """.formatted(equipoLocalId, equipoVisitanteId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("PROGRAMADO"))
                .andExpect(jsonPath("$.equipoLocalId").value(equipoLocalId.toString()))
                .andExpect(jsonPath("$.equipoVisitanteId").value(equipoVisitanteId.toString()))
                .andReturn();
        String partidoId = campo(crearResult, "id");
        assertThat(crearResult.getResponse().getHeader("Location"))
                .isEqualTo("/api/partidos/" + partidoId);

        // ── 2. Crear set: 201 + setId ──
        MvcResult setResult = mockMvc
                .perform(post("/api/partidos/{partidoId}/sets", partidoId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.numeroSet").value(1))
                .andReturn();
        String setId = campo(setResult, "setId");

        // ── 3. Iniciar partido con ese set: 200 ──
        mockMvc.perform(post("/api/partidos/{partidoId}/inicio", partidoId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"setId\":\"%s\"}".formatted(setId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value("Partido iniciado correctamente"));

        // ── 4. Confirmar punto: 200 ──
        mockMvc.perform(post("/api/partidos/{partidoId}/confirmar-punto", partidoId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"equipoId":"%s","jugadorId":"%s","fundamento":"ATAQUE"}
                                """.formatted(equipoLocalId, jugadorSaleId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value("Punto registrado"));

        // ── 5. Sustitución regular: 201 + REGULAR + 5 cambios restantes ──
        mockMvc.perform(
                        post("/api/partidos/{partidoId}/sets/{setId}/sustituciones", partidoId, setId)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                        {"equipoId":"%s","jugadorSaleId":"%s","jugadorEntraId":"%s"}
                                        """.formatted(equipoLocalId, jugadorSaleId, jugadorEntraId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.equipoId").value(equipoLocalId.toString()))
                .andExpect(jsonPath("$.jugadorSaleId").value(jugadorSaleId.toString()))
                .andExpect(jsonPath("$.jugadorEntraId").value(jugadorEntraId.toString()))
                .andExpect(jsonPath("$.tipo").value("REGULAR"))
                .andExpect(jsonPath("$.cambiosRestantes").value(5));

        // ── 6. Estadísticas del partido: proyección del punto ──
        mockMvc.perform(get("/api/partidos/{partidoId}/estadisticas", partidoId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partidoId").value(partidoId))
                .andExpect(jsonPath("$.equipoLocal.totales.ataques").value(1))
                .andExpect(jsonPath("$.equipoLocal.totales.puntos").value(1))
                .andExpect(jsonPath("$.equipoLocal.totales.ataquePorcentaje").value(100))
                .andExpect(jsonPath("$.equipoLocal.totales.bloqueos").value(0))
                .andExpect(jsonPath("$.equipoLocal.totales.saques").value(0))
                .andExpect(jsonPath("$.equipoLocal.totales.errores").value(0))
                .andExpect(jsonPath("$.sets[0].numeroSet").value(1))
                .andExpect(jsonPath("$.sets[0].estado").value("EN_CURSO"))
                .andExpect(jsonPath("$.sets[0].equipoLocal.totales.ataques").value(1))
                .andExpect(jsonPath("$.equipoLocal.jugadores[0].jugadorId")
                        .value(jugadorSaleId.toString()))
                .andExpect(jsonPath("$.equipoLocal.jugadores[0].valores.puntos").value(1))
                .andExpect(jsonPath("$.equipoLocal.jugadores[0].valores.ataquePorcentaje")
                        .value(100))
                .andExpect(jsonPath("$.equipoVisitante.jugadores").isEmpty());

        // ── 7. Pizarra en vivo: el snapshot incluye las estadísticas ──
        mockMvc.perform(get("/api/partidos/{partidoId}/pizarra", partidoId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estadisticas.equipoLocal.totales.ataques").value(1));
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
