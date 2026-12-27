package com.mrusedev.voleytrack.adapter.in.web;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.port.in.GestorJugadorPort;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(JugadorController.class)
class JugadorControllerTest {

    @Autowired private MockMvc mockMvc;

    @MockitoBean private GestorJugadorPort gestorJugadorPort;

    private static final String CUERPO =
            """
            {"nombre":"Ana","apellido":"Perez","fechaNacimiento":"2000-01-01"}
            """;

    private static final String CUERPO_EDICION =
            """
            {"nombre":"Ana María","apellido":"Gomez","fechaNacimiento":"2001-02-02"}
            """;

    @Test
    void crearDevuelve201ConLaRutaDelJugadorCreado() throws Exception {
        UUID id = UUID.randomUUID();
        when(gestorJugadorPort.crear(any()))
                .thenReturn(new JugadorDTO(id, "Ana", "Perez", "2000-01-01", true));

        mockMvc.perform(post("/api/jugadores").contentType(APPLICATION_JSON).content(CUERPO))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/api/jugadores/" + id)))
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.nombre").value("Ana"))
                .andExpect(jsonPath("$.activo").value(true));
    }

    @Test
    void unaReglaDeNegocioDevuelve409() throws Exception {
        when(gestorJugadorPort.crear(any()))
                .thenThrow(
                        new com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException(
                                "Datos inválidos"));

        mockMvc.perform(post("/api/jugadores").contentType(APPLICATION_JSON).content(CUERPO))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void obtenerDevuelveElJugador() throws Exception {
        UUID id = UUID.randomUUID();
        when(gestorJugadorPort.obtenerJugador(id))
                .thenReturn(new JugadorDTO(id, "Ana", "Perez", "2000-01-01", true));

        mockMvc.perform(get("/api/jugadores/{jugadorId}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.nombre").value("Ana"))
                .andExpect(jsonPath("$.activo").value(true));
    }

    @Test
    void obtenerInexistenteDevuelve404ConMensaje() throws Exception {
        UUID id = UUID.randomUUID();
        when(gestorJugadorPort.obtenerJugador(id))
                .thenThrow(new com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException(
                        "Jugador no encontrado: " + id));

        mockMvc.perform(get("/api/jugadores/{jugadorId}", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("Jugador no encontrado: " + id));
    }

    @Test
    void listarJugadoresDevuelve200ConTodosLosJugadores() throws Exception {
        UUID activoId = UUID.randomUUID();
        UUID inactivoId = UUID.randomUUID();
        when(gestorJugadorPort.obtenerJugadores())
                .thenReturn(List.of(
                        new JugadorDTO(activoId, "Ana", "Perez", "2000-01-01", true),
                        new JugadorDTO(inactivoId, "Beto", "Gomez", "2001-02-02", false)));

        mockMvc.perform(get("/api/jugadores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(activoId.toString()))
                .andExpect(jsonPath("$[0].nombre").value("Ana"))
                .andExpect(jsonPath("$[0].apellido").value("Perez"))
                .andExpect(jsonPath("$[0].fechaNacimiento").value("2000-01-01"))
                .andExpect(jsonPath("$[0].activo").value(true))
                .andExpect(jsonPath("$[1].id").value(inactivoId.toString()))
                .andExpect(jsonPath("$[1].activo").value(false));

        verify(gestorJugadorPort).obtenerJugadores();
    }

    @Test
    void listarJugadoresSinJugadoresDevuelve200ConListaVacia() throws Exception {
        when(gestorJugadorPort.obtenerJugadores()).thenReturn(List.of());

        mockMvc.perform(get("/api/jugadores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void actualizarJugadorDevuelve200ConElJugadorActualizado() throws Exception {
        UUID id = UUID.randomUUID();
        when(gestorJugadorPort.actualizarJugador(eq(id), any()))
                .thenReturn(new JugadorDTO(id, "Ana María", "Gomez", "2001-02-02", true));

        mockMvc.perform(put("/api/jugadores/{jugadorId}", id)
                        .contentType(APPLICATION_JSON)
                        .content(CUERPO_EDICION))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.nombre").value("Ana María"))
                .andExpect(jsonPath("$.apellido").value("Gomez"))
                .andExpect(jsonPath("$.fechaNacimiento").value("2001-02-02"))
                .andExpect(jsonPath("$.activo").value(true));

        verify(gestorJugadorPort).actualizarJugador(eq(id), any());
    }

    @Test
    void actualizarJugadorInexistenteDevuelve404ConMensaje() throws Exception {
        UUID id = UUID.randomUUID();
        when(gestorJugadorPort.actualizarJugador(eq(id), any()))
                .thenThrow(new com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException(
                        "Jugador no encontrado: " + id));

        mockMvc.perform(put("/api/jugadores/{jugadorId}", id)
                        .contentType(APPLICATION_JSON)
                        .content(CUERPO_EDICION))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("Jugador no encontrado: " + id));
    }

    @Test
    void actualizarJugadorConNombreVacioDevuelve400() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(put("/api/jugadores/{jugadorId}", id)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"nombre":" ","apellido":"Perez","fechaNacimiento":"2000-01-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.mensaje").isNotEmpty());
        verifyNoInteractions(gestorJugadorPort);
    }

    @Test
    void darDeBajaJugadorDevuelve204() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(delete("/api/jugadores/{jugadorId}", id))
                .andExpect(status().isNoContent());

        verify(gestorJugadorPort).darDeBajaJugador(id);
    }

    @Test
    void darDeBajaJugadorInexistenteDevuelve404ConMensaje() throws Exception {
        UUID id = UUID.randomUUID();
        doThrow(new com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException(
                        "Jugador no encontrado: " + id))
                .when(gestorJugadorPort).darDeBajaJugador(id);

        mockMvc.perform(delete("/api/jugadores/{jugadorId}", id))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("Jugador no encontrado: " + id));
    }

    @Test
    void crearJugadorConNombreVacioDevuelve400() throws Exception {
        mockMvc.perform(post("/api/jugadores")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"nombre":" ","apellido":"Perez","fechaNacimiento":"2000-01-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.mensaje").isNotEmpty());
        verifyNoInteractions(gestorJugadorPort);
    }

    @Test
    void crearJugadorConApellidoVacioDevuelve400() throws Exception {
        mockMvc.perform(post("/api/jugadores")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"nombre":"Ana","apellido":"","fechaNacimiento":"2000-01-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.mensaje").isNotEmpty());
        verifyNoInteractions(gestorJugadorPort);
    }

    @Test
    void crearJugadorSinFechaNacimientoDevuelve400() throws Exception {
        mockMvc.perform(post("/api/jugadores")
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"nombre":"Ana","apellido":"Perez"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.mensaje").isNotEmpty());
        verifyNoInteractions(gestorJugadorPort);
    }

    @Test
    void actualizarJugadorSinFechaNacimientoDevuelve400() throws Exception {
        UUID id = UUID.randomUUID();

        mockMvc.perform(put("/api/jugadores/{jugadorId}", id)
                        .contentType(APPLICATION_JSON)
                        .content("""
                                {"nombre":"Ana","apellido":"Perez"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(jsonPath("$.mensaje").isNotEmpty());
        verifyNoInteractions(gestorJugadorPort);
    }
}
