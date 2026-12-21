package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.in.GestorEquipoPort;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(EquipoController.class)
class EquipoControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private GestorPartidoPort gestorPartidoPort;

	@MockitoBean
	private GestorEquipoPort gestorEquipoPort;

	@Test
	void jugadoresDisponiblesDevuelve200ConLaLista() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorPartidoPort.cargarJugadoresDisponibles(equipoId))
				.thenReturn(List.of(new JugadorDTO(jugadorId, "Ana", "Uno", "2000-01-01", 7, "LIBERO", true)));

		mockMvc.perform(get("/api/equipos/{equipoId}/jugadores", equipoId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(jugadorId.toString()))
				.andExpect(jsonPath("$[0].nombre").value("Ana"))
				.andExpect(jsonPath("$[0].apellido").value("Uno"))
				.andExpect(jsonPath("$[0].fechaNacimiento").value("2000-01-01"))
				.andExpect(jsonPath("$[0].dorsal").value(7))
				.andExpect(jsonPath("$[0].posicion").value("LIBERO"))
				.andExpect(jsonPath("$[0].activo").value(true));

		verify(gestorPartidoPort).cargarJugadoresDisponibles(equipoId);
	}

	@Test
	void jugadoresDeEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID equipoId = UUID.randomUUID();
		when(gestorPartidoPort.cargarJugadoresDisponibles(equipoId))
				.thenThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));

		mockMvc.perform(get("/api/equipos/{equipoId}/jugadores", equipoId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + equipoId));
	}

	@Test
	void crearDevuelve201ConLaRutaDelEquipo() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.crear(any()))
				.thenReturn(new com.mrusedev.voleytrack.application.dto.out.EquipoDTO(id, "Club A", "DT", true));

		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club A","entrenador":"DT","jugadores":[]}"""))
				.andExpect(status().isCreated())
				.andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
						.string("Location", org.hamcrest.Matchers.containsString("/api/equipos/" + id)))
				.andExpect(jsonPath("$.id").value(id.toString()))
				.andExpect(jsonPath("$.nombreClub").value("Club A"))
				.andExpect(jsonPath("$.activo").value(true));
	}

	@Test
	void crearConNombreDuplicadoDevuelve409() throws Exception {
		when(gestorEquipoPort.crear(any()))
				.thenThrow(new com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException(
						"Ya existe un equipo con ese nombre"));

		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club A","entrenador":"DT","jugadores":[]}"""))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.mensaje").value("Ya existe un equipo con ese nombre"));
	}

	@Test
	void listarEquiposDevuelve200ConTodosLosEquipos() throws Exception {
		UUID activoId = UUID.randomUUID();
		UUID inactivoId = UUID.randomUUID();
		when(gestorEquipoPort.obtenerEquipos())
				.thenReturn(List.of(
						new com.mrusedev.voleytrack.application.dto.out.EquipoDTO(activoId, "Club A", "DT", true),
						new com.mrusedev.voleytrack.application.dto.out.EquipoDTO(inactivoId, "Club B", "DT", false)));

		mockMvc.perform(get("/api/equipos"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].id").value(activoId.toString()))
				.andExpect(jsonPath("$[0].nombreClub").value("Club A"))
				.andExpect(jsonPath("$[0].entrenador").value("DT"))
				.andExpect(jsonPath("$[0].activo").value(true))
				.andExpect(jsonPath("$[1].id").value(inactivoId.toString()))
				.andExpect(jsonPath("$[1].activo").value(false));

		verify(gestorEquipoPort).obtenerEquipos();
	}

	@Test
	void listarEquiposSinEquiposDevuelve200ConListaVacia() throws Exception {
		when(gestorEquipoPort.obtenerEquipos()).thenReturn(List.of());

		mockMvc.perform(get("/api/equipos"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isArray())
				.andExpect(jsonPath("$").isEmpty());
	}

	@Test
	void obtenerEquipoDevuelve200ConElEquipo() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.obtenerEquipo(id))
				.thenReturn(new com.mrusedev.voleytrack.application.dto.out.EquipoDTO(id, "Club A", "DT", true));

		mockMvc.perform(get("/api/equipos/{equipoId}", id))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id.toString()))
				.andExpect(jsonPath("$.nombreClub").value("Club A"))
				.andExpect(jsonPath("$.entrenador").value("DT"))
				.andExpect(jsonPath("$.activo").value(true));

		verify(gestorEquipoPort).obtenerEquipo(id);
	}

	@Test
	void obtenerEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.obtenerEquipo(id))
				.thenThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + id));

		mockMvc.perform(get("/api/equipos/{equipoId}", id))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + id));
	}
}
