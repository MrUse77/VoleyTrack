package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.out.MiembroPlantelDTO;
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
				.thenReturn(List.of(new MiembroPlantelDTO(jugadorId, "Ana", "Uno", "2000-01-01", "LIBERO", 7, true)));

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

	@Test
	void actualizarEquipoDevuelve200ConElEquipoActualizado() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.actualizarEquipo(eq(id), any()))
				.thenReturn(new com.mrusedev.voleytrack.application.dto.out.EquipoDTO(id, "Club B", "DT2", true));

		mockMvc.perform(put("/api/equipos/{equipoId}", id)
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club B","entrenador":"DT2"}"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id.toString()))
				.andExpect(jsonPath("$.nombreClub").value("Club B"))
				.andExpect(jsonPath("$.entrenador").value("DT2"))
				.andExpect(jsonPath("$.activo").value(true));

		verify(gestorEquipoPort).actualizarEquipo(eq(id), any());
	}

	@Test
	void actualizarEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.actualizarEquipo(eq(id), any()))
				.thenThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + id));

		mockMvc.perform(put("/api/equipos/{equipoId}", id)
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club B","entrenador":"DT2"}"""))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + id));
	}

	@Test
	void actualizarEquipoConNombreDuplicadoDevuelve409() throws Exception {
		UUID id = UUID.randomUUID();
		when(gestorEquipoPort.actualizarEquipo(eq(id), any()))
				.thenThrow(new com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException(
						"Ya existe un equipo con ese nombre"));

		mockMvc.perform(put("/api/equipos/{equipoId}", id)
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club B","entrenador":"DT2"}"""))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.mensaje").value("Ya existe un equipo con ese nombre"));
	}

	@Test
	void actualizarEquipoConNombreInvalidoDevuelve400() throws Exception {
		UUID id = UUID.randomUUID();

		mockMvc.perform(put("/api/equipos/{equipoId}", id)
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":" ","entrenador":"DT2"}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void darDeBajaEquipoDevuelve204() throws Exception {
		UUID id = UUID.randomUUID();

		mockMvc.perform(delete("/api/equipos/{equipoId}", id))
				.andExpect(status().isNoContent());

		verify(gestorEquipoPort).darDeBajaEquipo(id);
	}

	@Test
	void darDeBajaEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID id = UUID.randomUUID();
		doThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + id))
				.when(gestorEquipoPort).darDeBajaEquipo(id);

		mockMvc.perform(delete("/api/equipos/{equipoId}", id))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + id));
	}

	@Test
	void asignarJugadorDevuelve201ConElMiembro() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.asignarJugador(eq(equipoId), any()))
				.thenReturn(new MiembroPlantelDTO(jugadorId, "Ana", "Perez", "2000-01-01", "LIBERO", 8, true));

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":8,"posicion":"LIBERO"}""".formatted(jugadorId)))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", containsString("/api/equipos/" + equipoId + "/jugadores/" + jugadorId)))
				.andExpect(jsonPath("$.id").value(jugadorId.toString()))
				.andExpect(jsonPath("$.nombre").value("Ana"))
				.andExpect(jsonPath("$.dorsal").value(8))
				.andExpect(jsonPath("$.posicion").value("LIBERO"))
				.andExpect(jsonPath("$.activo").value(true));

		verify(gestorEquipoPort).asignarJugador(eq(equipoId), any());
	}

	@Test
	void asignarJugadorConEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.asignarJugador(eq(equipoId), any()))
				.thenThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":8,"posicion":"LIBERO"}""".formatted(jugadorId)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + equipoId));
	}

	@Test
	void asignarJugadorConDorsalDuplicadoDevuelve409() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.asignarJugador(eq(equipoId), any()))
				.thenThrow(new com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException(
						"El dorsal 8 está repetido en el plantel del equipo"));

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":8,"posicion":"LIBERO"}""".formatted(jugadorId)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.mensaje").value("El dorsal 8 está repetido en el plantel del equipo"));
	}

	@Test
	void asignarJugadorConPosicionInvalidaDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.asignarJugador(eq(equipoId), any()))
				.thenThrow(new IllegalArgumentException("Posición inválida: VOLADOR"));

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":8,"posicion":"VOLADOR"}""".formatted(jugadorId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400));
	}

	@Test
	void actualizarMiembroDevuelve200ConElMiembroActualizado() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.actualizarMiembro(eq(equipoId), eq(jugadorId), any()))
				.thenReturn(new MiembroPlantelDTO(jugadorId, "Ana", "Perez", "2000-01-01", "LIBERO", 9, true));

		mockMvc.perform(put("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":9,"posicion":"LIBERO"}"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(jugadorId.toString()))
				.andExpect(jsonPath("$.dorsal").value(9))
				.andExpect(jsonPath("$.posicion").value("LIBERO"));

		verify(gestorEquipoPort).actualizarMiembro(eq(equipoId), eq(jugadorId), any());
	}

	@Test
	void actualizarMiembroInexistenteDevuelve404ConMensaje() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.actualizarMiembro(eq(equipoId), eq(jugadorId), any()))
				.thenThrow(new RecursoNoEncontradoException(
						"El jugador no pertenece al equipo: " + jugadorId));

		mockMvc.perform(put("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":9,"posicion":"LIBERO"}"""))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.mensaje").value("El jugador no pertenece al equipo: " + jugadorId));
	}

	@Test
	void actualizarMiembroConDorsalDuplicadoDevuelve409() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		when(gestorEquipoPort.actualizarMiembro(eq(equipoId), eq(jugadorId), any()))
				.thenThrow(new com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException(
						"El dorsal 9 está repetido en el plantel del equipo"));

		mockMvc.perform(put("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":9,"posicion":"LIBERO"}"""))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.mensaje").value("El dorsal 9 está repetido en el plantel del equipo"));
	}

	@Test
	void desasignarJugadorDevuelve204() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();

		mockMvc.perform(delete("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId))
				.andExpect(status().isNoContent());

		verify(gestorEquipoPort).desasignarJugador(equipoId, jugadorId);
	}

	@Test
	void desasignarJugadorNoMiembroDevuelve404ConMensaje() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		doThrow(new RecursoNoEncontradoException("El jugador no pertenece al equipo: " + jugadorId))
				.when(gestorEquipoPort).desasignarJugador(equipoId, jugadorId);

		mockMvc.perform(delete("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.mensaje").value("El jugador no pertenece al equipo: " + jugadorId));
	}

	@Test
	void crearEquipoConNombreClubVacioDevuelve400() throws Exception {
		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":" ","entrenador":"DT","jugadores":[]}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void crearEquipoConListaDeJugadoresNulaDevuelve400() throws Exception {
		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club A","entrenador":"DT","jugadores":null}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void crearEquipoConJugadorAnidadoInvalidoDevuelve400() throws Exception {
		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club A","entrenador":"DT","jugadores":[
								  {"nombre":"","apellido":"Perez","fechaNacimiento":"2000-01-01","posicion":"ARMADOR","dorsal":7}
								]}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void crearEquipoConDorsalCeroEnJugadorAnidadoDevuelve400() throws Exception {
		mockMvc.perform(post("/api/equipos")
						.contentType(APPLICATION_JSON)
						.content("""
								{"nombreClub":"Club A","entrenador":"DT","jugadores":[
								  {"nombre":"Ana","apellido":"Perez","fechaNacimiento":"2000-01-01","posicion":"ARMADOR","dorsal":0}
								]}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void asignarJugadorSinJugadorIdDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":8,"posicion":"LIBERO"}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void asignarJugadorConDorsalNoPositivoDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":0,"posicion":"LIBERO"}""".formatted(jugadorId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void asignarJugadorConPosicionVaciaDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();

		mockMvc.perform(post("/api/equipos/{equipoId}/jugadores", equipoId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"jugadorId":"%s","dorsal":8,"posicion":" "}""".formatted(jugadorId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void actualizarMiembroConDorsalNoPositivoDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();

		mockMvc.perform(put("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":0,"posicion":"LIBERO"}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}

	@Test
	void actualizarMiembroConPosicionVaciaDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();

		mockMvc.perform(put("/api/equipos/{equipoId}/jugadores/{jugadorId}", equipoId, jugadorId)
						.contentType(APPLICATION_JSON)
						.content("""
								{"dorsal":9,"posicion":""}"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorEquipoPort);
	}
}
