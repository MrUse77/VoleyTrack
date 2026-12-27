package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.in.CrearPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.DatosInicioPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaEquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaSetDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaValoresDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticasPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PizarraEnVivoDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import com.mrusedev.voleytrack.application.port.in.GestorPizarraPort;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(PartidoController.class)
class PartidoControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private GestorPartidoPort gestorPartidoPort;

	@MockitoBean
	private GestorPizarraPort gestorPizarraPort;

	@Test
	void inicioDevuelveDatosDelPartido() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPartidoPort.cargarDatosInicio(partidoId))
				.thenReturn(new DatosInicioPartidoDTO(partidoId, "Club A", "Club B", 5, 3, "PROGRAMADO"));

		mockMvc.perform(get("/api/partidos/{partidoId}/inicio", partidoId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.partidoId").value(partidoId.toString()));
	}

	@Test
	void inicioInexistenteDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPartidoPort.cargarDatosInicio(partidoId))
				.thenThrow(new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));

		mockMvc.perform(get("/api/partidos/{partidoId}/inicio", partidoId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Partido no encontrado: " + partidoId));
	}

	private EstadisticaValoresDTO valores(int ataques, int bloqueos, int saques,
			int erroresNoForzados, int erroresSaque, int puntos, int ataquePorcentaje) {
		return new EstadisticaValoresDTO(ataques, bloqueos, saques,
				erroresNoForzados + erroresSaque, 0, 0,
				erroresNoForzados, erroresSaque, puntos, ataquePorcentaje);
	}

	private EstadisticaValoresDTO valoresEnCero() {
		return valores(0, 0, 0, 0, 0, 0, 0);
	}

	/** Proyección mínima real, para probar la serialización del JSON. */
	private EstadisticasPartidoDTO estadisticasDePrueba(UUID partidoId, UUID localId,
			UUID visitanteId) {
		EstadisticaValoresDTO totalesLocal = valores(1, 0, 0, 0, 0, 1, 100);
		EstadisticaEquipoDTO local = new EstadisticaEquipoDTO(localId, "Club A", totalesLocal,
				List.of(new EstadisticaJugadorDTO(UUID.randomUUID(), "Jugador", "Local",
						totalesLocal)));
		EstadisticaEquipoDTO visitante = new EstadisticaEquipoDTO(visitanteId, "Club B",
				valoresEnCero(), List.of());
		return new EstadisticasPartidoDTO(partidoId, local, visitante,
				List.of(new EstadisticaSetDTO(1, false, "EN_CURSO", local, visitante)));
	}

	@Test
	void pizarraDevuelveEstadoEnVivo() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		PizarraEnVivoDTO pizarra = new PizarraEnVivoDTO(
				new PizarraEnVivoDTO.EquipoPizarraDTO(localId, "Club A"),
				new PizarraEnVivoDTO.EquipoPizarraDTO(visitanteId, "Club B"),
				1,
				0,
				new PizarraEnVivoDTO.SetActualDTO(2, false, 25, 2, 2),
				visitanteId,
				"EN_CURSO",
				"EN_CURSO",
				List.of(new PizarraEnVivoDTO.EventoPizarraDTO(
						UUID.randomUUID(), "Jugador Local", "ATAQUE")),
				estadisticasDePrueba(partidoId, localId, visitanteId));
		when(gestorPizarraPort.obtenerPizarra(partidoId)).thenReturn(pizarra);

		mockMvc.perform(get("/api/partidos/{partidoId}/pizarra", partidoId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.equipoLocal.nombre").value("Club A"))
				.andExpect(jsonPath("$.setsLocal").value(1))
				.andExpect(jsonPath("$.setActual.numeroSet").value(2))
				.andExpect(jsonPath("$.setActual.limitePuntos").value(25))
				.andExpect(jsonPath("$.equipoSaqueId").value(visitanteId.toString()))
				.andExpect(jsonPath("$.estadoPartido").value("EN_CURSO"))
				.andExpect(jsonPath("$.ultimosEventos[0].tipoFundamento").value("ATAQUE"))
				.andExpect(jsonPath("$.estadisticas.partidoId").value(partidoId.toString()))
				.andExpect(jsonPath("$.estadisticas.equipoLocal.totales.ataques").value(1))
				.andExpect(jsonPath("$.estadisticas.sets[0].estado").value("EN_CURSO"));
	}

	@Test
	void estadisticasDevuelveLaProyeccionDelPartido() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		UUID jugadorLocalId = UUID.randomUUID();
		when(gestorPizarraPort.obtenerEstadisticas(partidoId))
				.thenReturn(new EstadisticasPartidoDTO(
						partidoId,
						new EstadisticaEquipoDTO(localId, "Club A",
								valores(2, 1, 1, 1, 0, 4, 50),
								List.of(new EstadisticaJugadorDTO(jugadorLocalId, "Jugador", "Local",
										valores(2, 0, 0, 0, 0, 2, 100)))),
						new EstadisticaEquipoDTO(visitanteId, "Club B", valoresEnCero(), List.of()),
						List.of(new EstadisticaSetDTO(1, false, "EN_CURSO",
								new EstadisticaEquipoDTO(localId, "Club A",
										valores(2, 1, 1, 1, 0, 4, 50), List.of()),
								new EstadisticaEquipoDTO(visitanteId, "Club B", valoresEnCero(),
										List.of())))));

		mockMvc.perform(get("/api/partidos/{partidoId}/estadisticas", partidoId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.partidoId").value(partidoId.toString()))
				.andExpect(jsonPath("$.equipoLocal.equipoId").value(localId.toString()))
				.andExpect(jsonPath("$.equipoLocal.nombre").value("Club A"))
				.andExpect(jsonPath("$.equipoLocal.totales.ataques").value(2))
				.andExpect(jsonPath("$.equipoLocal.totales.errores").value(1))
				.andExpect(jsonPath("$.equipoLocal.totales.puntosJugados").value(0))
				.andExpect(jsonPath("$.equipoLocal.totales.puntos").value(4))
				.andExpect(jsonPath("$.equipoLocal.totales.ataquePorcentaje").value(50))
				.andExpect(jsonPath("$.equipoLocal.jugadores[0].jugadorId")
						.value(jugadorLocalId.toString()))
				.andExpect(jsonPath("$.equipoLocal.jugadores[0].valores.puntosJugados").value(0))
				.andExpect(jsonPath("$.equipoLocal.jugadores[0].valores.puntos").value(2))
				.andExpect(jsonPath("$.sets[0].numeroSet").value(1))
				.andExpect(jsonPath("$.sets[0].estado").value("EN_CURSO"))
				.andExpect(jsonPath("$.sets[0].equipoLocal.totales.ataques").value(2))
				.andExpect(jsonPath("$.sets[0].equipoLocal.totales.puntos").value(4));

		verify(gestorPizarraPort).obtenerEstadisticas(partidoId);
	}

	@Test
	void estadisticasInexistenteDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPizarraPort.obtenerEstadisticas(partidoId))
				.thenThrow(new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));

		mockMvc.perform(get("/api/partidos/{partidoId}/estadisticas", partidoId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Partido no encontrado: " + partidoId));
	}

	@Test
	void pizarraConReglaDeNegocioDevuelve409() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPizarraPort.obtenerPizarra(partidoId))
				.thenThrow(new ReglaDeNegocioException("Regla de negocio violada"));

		mockMvc.perform(get("/api/partidos/{partidoId}/pizarra", partidoId))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"));
	}

	@Test
	void crearPartidoDevuelve201ConElPartidoCreado() throws Exception {
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		UUID partidoId = UUID.randomUUID();
		LocalDateTime fechaHora = LocalDateTime.of(2026, 12, 23, 18, 30);
		when(gestorPartidoPort.crearPartido(any(CrearPartidoDTO.class)))
				.thenReturn(new PartidoDTO(partidoId, localId, "Club A", visitanteId, "Club B",
						fechaHora, "PROGRAMADO"));

		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoLocalId":"%s","equipoVisitanteId":"%s","fechaHora":"2026-12-23T18:30:00"}"""
							.formatted(localId, visitanteId)))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", containsString("/api/partidos/" + partidoId)))
				.andExpect(jsonPath("$.id").value(partidoId.toString()))
				.andExpect(jsonPath("$.equipoLocalId").value(localId.toString()))
				.andExpect(jsonPath("$.equipoLocalNombre").value("Club A"))
				.andExpect(jsonPath("$.equipoVisitanteId").value(visitanteId.toString()))
				.andExpect(jsonPath("$.equipoVisitanteNombre").value("Club B"))
				.andExpect(jsonPath("$.fechaHora").value("2026-12-23T18:30:00"))
				.andExpect(jsonPath("$.estado").value("PROGRAMADO"));

		ArgumentCaptor<CrearPartidoDTO> captor = ArgumentCaptor.forClass(CrearPartidoDTO.class);
		verify(gestorPartidoPort).crearPartido(captor.capture());
		CrearPartidoDTO enviado = captor.getValue();
		assertThat(enviado.equipoLocalId()).isEqualTo(localId);
		assertThat(enviado.equipoVisitanteId()).isEqualTo(visitanteId);
		assertThat(enviado.fechaHora()).isEqualTo(fechaHora);
	}

	@Test
	void crearPartidoSinEquipoLocalDevuelve400() throws Exception {
		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoVisitanteId":"%s","fechaHora":"2026-12-23T18:30:00"}"""
							.formatted(UUID.randomUUID())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void crearPartidoSinEquipoVisitanteDevuelve400() throws Exception {
		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoLocalId":"%s","fechaHora":"2026-12-23T18:30:00"}"""
							.formatted(UUID.randomUUID())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void crearPartidoSinFechaHoraDevuelve400() throws Exception {
		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoLocalId":"%s","equipoVisitanteId":"%s"}"""
							.formatted(UUID.randomUUID(), UUID.randomUUID())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").isNotEmpty());
		verifyNoInteractions(gestorPartidoPort);
	}

	@Test
	void crearPartidoConEquipoInexistenteDevuelve404ConMensaje() throws Exception {
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		when(gestorPartidoPort.crearPartido(any(CrearPartidoDTO.class)))
				.thenThrow(new RecursoNoEncontradoException("Equipo no encontrado: " + localId));

		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoLocalId":"%s","equipoVisitanteId":"%s","fechaHora":"2026-12-23T18:30:00"}"""
							.formatted(localId, visitanteId)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Equipo no encontrado: " + localId));
	}

	@Test
	void crearPartidoConEquiposIgualesDevuelve409ConMensaje() throws Exception {
		UUID localId = UUID.randomUUID();
		when(gestorPartidoPort.crearPartido(any(CrearPartidoDTO.class)))
				.thenThrow(new ReglaDeNegocioException(
						"El equipo local y el equipo visitante no pueden ser el mismo"));

		mockMvc.perform(post("/api/partidos")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"equipoLocalId":"%s","equipoVisitanteId":"%s","fechaHora":"2026-12-23T18:30:00"}"""
							.formatted(localId, localId)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409))
				.andExpect(jsonPath("$.error").value("Conflict"))
				.andExpect(jsonPath("$.mensaje")
						.value("El equipo local y el equipo visitante no pueden ser el mismo"));
	}

	@Test
	void listarPartidosSinFiltrosDevuelve200ConElListado() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		when(gestorPartidoPort.listarPartidos(null, null))
				.thenReturn(List.of(new PartidoDTO(partidoId, localId, "Club A", visitanteId, "Club B",
						LocalDateTime.of(2026, 12, 23, 18, 30), "PROGRAMADO")));

		mockMvc.perform(get("/api/partidos"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(partidoId.toString()))
				.andExpect(jsonPath("$[0].equipoLocalId").value(localId.toString()))
				.andExpect(jsonPath("$[0].equipoLocalNombre").value("Club A"))
				.andExpect(jsonPath("$[0].equipoVisitanteId").value(visitanteId.toString()))
				.andExpect(jsonPath("$[0].equipoVisitanteNombre").value("Club B"))
				.andExpect(jsonPath("$[0].fechaHora").value("2026-12-23T18:30:00"))
				.andExpect(jsonPath("$[0].estado").value("PROGRAMADO"));

		verify(gestorPartidoPort).listarPartidos(null, null);
	}

	@Test
	void listarPartidosConFiltrosDelegaEstadoYFecha() throws Exception {
		when(gestorPartidoPort.listarPartidos("EN_CURSO", LocalDate.of(2026, 12, 23)))
				.thenReturn(List.of());

		mockMvc.perform(get("/api/partidos")
					.param("estado", "EN_CURSO")
					.param("fecha", "2026-12-23"))
				.andExpect(status().isOk());

		verify(gestorPartidoPort).listarPartidos("EN_CURSO", LocalDate.of(2026, 12, 23));
	}

	@Test
	void listarPartidosConEstadoInvalidoDevuelve400ConMensaje() throws Exception {
		when(gestorPartidoPort.listarPartidos("X", null))
				.thenThrow(new IllegalArgumentException("Estado de partido inválido: X"));

		mockMvc.perform(get("/api/partidos")
					.param("estado", "X"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.error").value("Bad Request"))
				.andExpect(jsonPath("$.mensaje").value("Estado de partido inválido: X"));
	}

	@Test
	void detalleDevuelve200ConElPartido() throws Exception {
		UUID partidoId = UUID.randomUUID();
		UUID localId = UUID.randomUUID();
		UUID visitanteId = UUID.randomUUID();
		when(gestorPartidoPort.obtenerPartido(partidoId))
				.thenReturn(new PartidoDTO(partidoId, localId, "Club A", visitanteId, "Club B",
						LocalDateTime.of(2026, 12, 23, 18, 30), "PROGRAMADO"));

		mockMvc.perform(get("/api/partidos/{partidoId}", partidoId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(partidoId.toString()))
				.andExpect(jsonPath("$.equipoLocalNombre").value("Club A"))
				.andExpect(jsonPath("$.equipoVisitanteNombre").value("Club B"))
				.andExpect(jsonPath("$.estado").value("PROGRAMADO"));
	}

	@Test
	void detalleInexistenteDevuelve404ConMensaje() throws Exception {
		UUID partidoId = UUID.randomUUID();
		when(gestorPartidoPort.obtenerPartido(partidoId))
				.thenThrow(new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));

		mockMvc.perform(get("/api/partidos/{partidoId}", partidoId))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404))
				.andExpect(jsonPath("$.error").value("Not Found"))
				.andExpect(jsonPath("$.mensaje").value("Partido no encontrado: " + partidoId));
	}
}
