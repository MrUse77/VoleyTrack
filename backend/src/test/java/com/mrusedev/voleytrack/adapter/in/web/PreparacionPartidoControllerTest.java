package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.out.AlineacionPreviewDTO;
import com.mrusedev.voleytrack.application.dto.in.RegistrarSustitucionDTO;
import com.mrusedev.voleytrack.application.dto.out.ConfirmacionDTO;
import com.mrusedev.voleytrack.application.dto.out.InicioSetDTO;
import com.mrusedev.voleytrack.application.dto.out.SustitucionRegistradaDTO;
import com.mrusedev.voleytrack.application.dto.in.JugadorEnPosicion;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(PreparacionPartidoController.class)
class PreparacionPartidoControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private GestorPartidoPort gestorPartidoPort;

	@Test
	void crearSetDevuelve201ConElSetCreado() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		when(gestorPartidoPort.crearSet(partidoId))
				.thenReturn(new InicioSetDTO(setId, 1, false, 25));

		mockMvc.perform(post("/api/partidos/{partidoId}/sets", partidoId))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.setId").value(setId.toString()))
				.andExpect(jsonPath("$.numeroSet").value(1))
				.andExpect(jsonPath("$.limitePuntos").value(25));

		verify(gestorPartidoPort).crearSet(partidoId);
	}

	@Test
	void guardarAlineacionDevuelve200ConElPreview() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		UUID jugadorId = UUID.randomUUID();
		AlineacionPreviewDTO preview = new AlineacionPreviewDTO(equipoId, "Club Local", List.of(
				new AlineacionPreviewDTO.JugadorEnPosicionDTO(jugadorId, "Ana", "Uno", 1, 1, true)));
		when(gestorPartidoPort.guardarAlineacion(eq(partidoId), eq(setId), eq(equipoId), anyList()))
				.thenReturn(preview);

		String body = "[{\"jugadorId\":\"" + jugadorId + "\",\"posicionEnCancha\":1}]";

		mockMvc.perform(put("/api/partidos/{partidoId}/sets/{setId}/alineacion", partidoId, setId)
						.param("equipoId", equipoId.toString())
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.equipoId").value(equipoId.toString()))
				.andExpect(jsonPath("$.equipoNombre").value("Club Local"))
				.andExpect(jsonPath("$.jugadores[0].jugadorId").value(jugadorId.toString()))
				.andExpect(jsonPath("$.jugadores[0].posicionEnCancha").value(1));

		verify(gestorPartidoPort).guardarAlineacion(
				eq(partidoId), eq(setId), eq(equipoId),
				eq(List.of(new JugadorEnPosicion(jugadorId, 1))));
	}

	@Test
	void seleccionarSaqueInicialDevuelve204YDelegaEnElPuerto() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/saque-inicial", partidoId, setId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"equipoId\":\"" + equipoId + "\"}"))
				.andExpect(status().isNoContent());

		verify(gestorPartidoPort).seleccionarEquipoSaqueInicial(partidoId, setId, equipoId);
	}

	@Test
	void seleccionarSaqueInicialConSetDeOtroPartidoDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		doThrow(new RecursoNoEncontradoException("Set no encontrado: " + setId))
				.when(gestorPartidoPort).seleccionarEquipoSaqueInicial(partidoId, setId, equipoId);

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/saque-inicial", partidoId, setId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"equipoId\":\"" + equipoId + "\"}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Set no encontrado: " + setId));
	}

	@Test
	void confirmarInicioDevuelve200ConLaConfirmacion() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		when(gestorPartidoPort.confirmarInicioPartido(partidoId, setId))
				.thenReturn(ConfirmacionDTO.ok("Partido iniciado correctamente"));

		mockMvc.perform(post("/api/partidos/{partidoId}/inicio", partidoId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"setId\":\"" + setId + "\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.mensaje").value("Partido iniciado correctamente"));

		verify(gestorPartidoPort).confirmarInicioPartido(partidoId, setId);
	}

	@Test
	void confirmarInicioConReglaDeNegocioDevuelve409() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		doThrow(new ReglaDeNegocioException("Error al iniciar el partido: x"))
				.when(gestorPartidoPort).confirmarInicioPartido(partidoId, setId);

		mockMvc.perform(post("/api/partidos/{partidoId}/inicio", partidoId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"setId\":\"" + setId + "\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.mensaje").value("Error al iniciar el partido: x"));
	}

	@Test
	void crearSetConPartidoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPartidoPort.crearSet(partidoId))
				.thenThrow(new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));

		mockMvc.perform(post("/api/partidos/{partidoId}/sets", partidoId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Partido no encontrado: " + partidoId));
	}

	@Test
	void crearSetConPartidoFinalizadoDevuelve409ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		doThrow(new ReglaDeNegocioException("El partido ya está finalizado"))
				.when(gestorPartidoPort).crearSet(partidoId);

		mockMvc.perform(post("/api/partidos/{partidoId}/sets", partidoId))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.mensaje").value("El partido ya está finalizado"));
	}

	@Test
	void guardarAlineacionConRecursoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		when(gestorPartidoPort.guardarAlineacion(eq(partidoId), eq(setId), eq(equipoId), anyList()))
				.thenThrow(new RecursoNoEncontradoException("Set no encontrado: " + setId));

		mockMvc.perform(put("/api/partidos/{partidoId}/sets/{setId}/alineacion", partidoId, setId)
						.param("equipoId", equipoId.toString())
						.contentType(MediaType.APPLICATION_JSON)
						.content("[]"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.mensaje").value("Set no encontrado: " + setId));
	}

	@Test
	void registrarSustitucionDevuelve201ConLaSustitucionRegistrada() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		UUID jugadorSaleId = UUID.randomUUID();
		UUID jugadorEntraId = UUID.randomUUID();
		UUID sustitucionId = UUID.randomUUID();
		RegistrarSustitucionDTO request =
				new RegistrarSustitucionDTO(equipoId, jugadorSaleId, jugadorEntraId);
		when(gestorPartidoPort.registrarSustitucion(partidoId, setId, request))
				.thenReturn(new SustitucionRegistradaDTO(
						sustitucionId, equipoId, jugadorSaleId, jugadorEntraId, "REGULAR", 5));

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones", partidoId, setId)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoId":"%s","jugadorSaleId":"%s","jugadorEntraId":"%s"}"""
							.formatted(equipoId, jugadorSaleId, jugadorEntraId)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").value(sustitucionId.toString()))
				.andExpect(jsonPath("$.equipoId").value(equipoId.toString()))
				.andExpect(jsonPath("$.jugadorSaleId").value(jugadorSaleId.toString()))
				.andExpect(jsonPath("$.jugadorEntraId").value(jugadorEntraId.toString()))
				.andExpect(jsonPath("$.tipo").value("REGULAR"))
				.andExpect(jsonPath("$.cambiosRestantes").value(5));

		verify(gestorPartidoPort).registrarSustitucion(partidoId, setId, request);
	}

	@Test
	void registrarSustitucionSinEquipoDevuelve400() throws Exception {
		UUID jugadorSaleId = UUID.randomUUID();
		UUID jugadorEntraId = UUID.randomUUID();

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones",
						UUID.randomUUID(), UUID.randomUUID())
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"jugadorSaleId":"%s","jugadorEntraId":"%s"}"""
							.formatted(jugadorSaleId, jugadorEntraId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void registrarSustitucionSinJugadorQueSaleDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorEntraId = UUID.randomUUID();

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones",
						UUID.randomUUID(), UUID.randomUUID())
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoId":"%s","jugadorEntraId":"%s"}"""
							.formatted(equipoId, jugadorEntraId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void registrarSustitucionSinJugadorQueEntraDevuelve400() throws Exception {
		UUID equipoId = UUID.randomUUID();
		UUID jugadorSaleId = UUID.randomUUID();

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones",
						UUID.randomUUID(), UUID.randomUUID())
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoId":"%s","jugadorSaleId":"%s"}"""
							.formatted(equipoId, jugadorSaleId)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void registrarSustitucionSinCambiosDisponiblesDevuelve409ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		UUID jugadorSaleId = UUID.randomUUID();
		UUID jugadorEntraId = UUID.randomUUID();
		RegistrarSustitucionDTO request =
				new RegistrarSustitucionDTO(equipoId, jugadorSaleId, jugadorEntraId);
		doThrow(new ReglaDeNegocioException("No quedan cambios disponibles"))
				.when(gestorPartidoPort).registrarSustitucion(partidoId, setId, request);

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones", partidoId, setId)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoId":"%s","jugadorSaleId":"%s","jugadorEntraId":"%s"}"""
							.formatted(equipoId, jugadorSaleId, jugadorEntraId)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.mensaje").value("No quedan cambios disponibles"));
	}

	@Test
	void registrarSustitucionConSetNoEnCursoDevuelve409ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID setId = UUID.randomUUID();
		UUID equipoId = UUID.randomUUID();
		UUID jugadorSaleId = UUID.randomUUID();
		UUID jugadorEntraId = UUID.randomUUID();
		RegistrarSustitucionDTO request =
				new RegistrarSustitucionDTO(equipoId, jugadorSaleId, jugadorEntraId);
		doThrow(new ReglaDeNegocioException(
				"No se puede realizar sustitución: el set no está en curso"))
				.when(gestorPartidoPort).registrarSustitucion(partidoId, setId, request);

		mockMvc.perform(post("/api/partidos/{partidoId}/sets/{setId}/sustituciones", partidoId, setId)
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoId":"%s","jugadorSaleId":"%s","jugadorEntraId":"%s"}"""
							.formatted(equipoId, jugadorSaleId, jugadorEntraId)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.mensaje")
						.value("No se puede realizar sustitución: el set no está en curso"));
	}
}
