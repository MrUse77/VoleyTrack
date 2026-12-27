package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.out.EstadisticaValoresDTO;

import com.mrusedev.voleytrack.application.dto.out.EstadisticasPartidoDTO;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.mrusedev.voleytrack.application.dto.out.EstadisticaEquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaSetDTO;
import com.mrusedev.voleytrack.application.dto.out.PizarraEnVivoDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.out.PartidoRepositoryPort;
import com.mrusedev.voleytrack.domain.CantSets;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Partido;
import com.mrusedev.voleytrack.domain.Posicion;
import com.mrusedev.voleytrack.domain.SetPartido;
import com.mrusedev.voleytrack.domain.TipoFundamento;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class GestorPizarraTest {

    @Mock private PartidoRepositoryPort partidoRepo;

    @InjectMocks private GestorPizarra gestor;

    private Equipo equipoLocal;
    private Equipo equipoVisitante;
    private Jugador jugador;
    private Jugador jugadorLocalDos;
    private Jugador jugadorVisitante;
    private Partido partido;

    @BeforeEach
    void setUp() {
        equipoLocal = new Equipo(UUID.randomUUID(), "Club Local", "Entrenador L");
        equipoVisitante = new Equipo(UUID.randomUUID(), "Club Visitante", "Entrenador V");
        jugador = new Jugador(UUID.randomUUID(), "Jugador", "Test",
                LocalDate.of(2000, 1, 1));
        equipoLocal.agregarJugador(jugador, 10, Posicion.PUNTA_RECEPTOR);

        partido = new Partido(UUID.randomUUID(), equipoLocal, equipoVisitante, new CantSets(5));
    }

    // ── obtenerPizarra ──

    @Test
    void obtenerPizarraDerivaEstadoPuntosSaqueYEventosDelAgregado() {
        Jugador jugadorLocal2 = new Jugador(UUID.randomUUID(), "Jugador", "Local2",
                LocalDate.of(2000, 1, 1));
        Jugador jugadorVisitante = new Jugador(UUID.randomUUID(), "Jugador", "Visitante",
                LocalDate.of(2000, 1, 1));

        partido.iniciar();
        SetPartido set1 = partido.iniciarSet();
        set1.iniciar();
        for (int i = 0; i < 15; i++) {
            partido.anotarPunto(equipoLocal, jugador, TipoFundamento.ATAQUE);
        }
        for (int i = 0; i < 10; i++) {
            partido.anotarPunto(equipoLocal, jugadorLocal2, TipoFundamento.BLOQUEO);
        }

        SetPartido set2 = partido.iniciarSet();
        set2.iniciar();
        set2.asignarSaqueInicial(equipoVisitante);
        partido.anotarPunto(equipoLocal, jugador, TipoFundamento.SAQUE);
        partido.anotarPunto(equipoVisitante, jugadorVisitante, TipoFundamento.DEFENSA);
        partido.anotarPunto(equipoLocal, jugador, TipoFundamento.ATAQUE);
        partido.anotarPunto(equipoVisitante, jugadorVisitante, TipoFundamento.BLOQUEO);

        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        PizarraEnVivoDTO pizarra = gestor.obtenerPizarra(partido.getId());

        assertThat(pizarra.equipoLocal().id()).isEqualTo(equipoLocal.getId());
        assertThat(pizarra.equipoLocal().nombre()).isEqualTo("Club Local");
        assertThat(pizarra.equipoVisitante().id()).isEqualTo(equipoVisitante.getId());
        assertThat(pizarra.equipoVisitante().nombre()).isEqualTo("Club Visitante");
        assertThat(pizarra.setsLocal()).isEqualTo(1);
        assertThat(pizarra.setsVisitante()).isZero();
        assertThat(pizarra.setActual().numeroSet()).isEqualTo(2);
        assertThat(pizarra.setActual().esTieBreak()).isFalse();
        assertThat(pizarra.setActual().limitePuntos()).isEqualTo(25);
        assertThat(pizarra.setActual().puntosLocal()).isEqualTo(2);
        assertThat(pizarra.setActual().puntosVisitante()).isEqualTo(2);
        assertThat(pizarra.equipoSaqueId()).isEqualTo(equipoVisitante.getId());
        assertThat(pizarra.estadoPartido()).isEqualTo("EN_CURSO");
        assertThat(pizarra.estadoSet()).isEqualTo("EN_CURSO");
        assertThat(pizarra.ultimosEventos()).hasSize(10);
        assertThat(pizarra.ultimosEventos().getFirst().jugadorId()).isEqualTo(jugadorLocal2.getId());
        assertThat(pizarra.ultimosEventos().getFirst().jugadorNombre()).isEqualTo("Jugador Local2");
        assertThat(pizarra.ultimosEventos().getFirst().tipoFundamento()).isEqualTo("BLOQUEO");
        assertThat(pizarra.ultimosEventos().getLast().jugadorId()).isEqualTo(jugadorVisitante.getId());
        assertThat(pizarra.ultimosEventos().getLast().jugadorNombre()).isEqualTo("Jugador Visitante");
        assertThat(pizarra.ultimosEventos().getLast().tipoFundamento()).isEqualTo("BLOQUEO");
    }

    // ── obtenerEstadisticas ──

    /**
     * Fixture compartido de los tests de proyección: set 1 finalizado 25-0 con 25 ataques del
     * jugador local, y set 2 (actual, en curso) con eventos de los dos jugadores del local y del
     * visitante. Los eventos se acreditan al equipo del jugador que los registra.
     */
    private void dadoPartidoConEventosEnDosSets() {
        jugadorLocalDos = new Jugador(UUID.randomUUID(), "Jugador", "LocalDos",
                LocalDate.of(2000, 1, 1));
        jugadorVisitante = new Jugador(UUID.randomUUID(), "Jugador", "Visitante",
                LocalDate.of(2000, 1, 1));
        equipoLocal.agregarJugador(jugadorLocalDos, 7, Posicion.OPUESTO);

        partido.iniciar();

        // Set 1: el local se lleva 25-0 con 25 ataques de un único jugador
        SetPartido set1 = partido.iniciarSet();
        set1.iniciar();
        for (int i = 0; i < 25; i++) {
            partido.anotarPunto(equipoLocal, jugador, TipoFundamento.ATAQUE);
        }

        // Set 2: actual en curso
        SetPartido set2 = partido.iniciarSet();
        set2.iniciar();
        partido.anotarPunto(equipoLocal, jugador, TipoFundamento.ATAQUE);
        partido.anotarPunto(equipoLocal, jugador, TipoFundamento.SAQUE);
        partido.anotarPunto(equipoLocal, jugador, TipoFundamento.DEFENSA);
        partido.anotarPunto(equipoLocal, jugadorLocalDos, TipoFundamento.BLOQUEO);
        partido.anotarPunto(equipoLocal, jugadorLocalDos, TipoFundamento.ERROR_NO_FORZADO);
        partido.anotarPunto(equipoLocal, jugadorLocalDos, TipoFundamento.ERROR_SAQUE);
        partido.anotarPunto(equipoVisitante, jugadorVisitante, TipoFundamento.ATAQUE);
        partido.anotarPunto(equipoVisitante, jugadorVisitante, TipoFundamento.RECEPCION);
    }

    private EstadisticaJugadorDTO jugadorConId(List<EstadisticaJugadorDTO> jugadores,
                                               UUID jugadorId) {
        return jugadores.stream()
                .filter(j -> j.jugadorId().equals(jugadorId))
                .findFirst()
                .orElseThrow();
    }

    private void assertValoresEnCero(EstadisticaValoresDTO valores) {
        assertThat(valores.ataques()).isZero();
        assertThat(valores.bloqueos()).isZero();
        assertThat(valores.saques()).isZero();
        assertThat(valores.errores()).isZero();
        assertThat(valores.puntosJugados()).isZero();
        assertThat(valores.recepciones()).isZero();
        assertThat(valores.erroresNoForzados()).isZero();
        assertThat(valores.erroresSaque()).isZero();
        assertThat(valores.puntos()).isZero();
        assertThat(valores.ataquePorcentaje()).isZero();
    }

    @Test
    void obtenerEstadisticasDevuelveTotalesDelPartidoPorEquipo() {
        dadoPartidoConEventosEnDosSets();
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        EstadisticasPartidoDTO estadisticas = gestor.obtenerEstadisticas(partido.getId());

        assertThat(estadisticas.partidoId()).isEqualTo(partido.getId());

        EstadisticaEquipoDTO local = estadisticas.equipoLocal();
        assertThat(local.equipoId()).isEqualTo(equipoLocal.getId());
        assertThat(local.nombre()).isEqualTo("Club Local");
        assertThat(local.totales().ataques()).isEqualTo(26);
        assertThat(local.totales().bloqueos()).isEqualTo(1);
        assertThat(local.totales().saques()).isEqualTo(1);
        assertThat(local.totales().errores()).isEqualTo(2);
        assertThat(local.totales().puntosJugados()).isZero();
        assertThat(local.totales().recepciones()).isZero();
        assertThat(local.totales().erroresNoForzados()).isEqualTo(1);
        assertThat(local.totales().erroresSaque()).isEqualTo(1);
        assertThat(local.totales().puntos()).isEqualTo(28);
        assertThat(local.totales().ataquePorcentaje()).isEqualTo(93);

        EstadisticaEquipoDTO visitante = estadisticas.equipoVisitante();
        assertThat(visitante.equipoId()).isEqualTo(equipoVisitante.getId());
        assertThat(visitante.nombre()).isEqualTo("Club Visitante");
        assertThat(visitante.totales().ataques()).isEqualTo(1);
        assertThat(visitante.totales().recepciones()).isEqualTo(1);
        assertThat(visitante.totales().errores()).isZero();
        assertThat(visitante.totales().puntos()).isEqualTo(1);
        assertThat(visitante.totales().ataquePorcentaje()).isEqualTo(100);
    }

    @Test
    void obtenerEstadisticasListaSoloJugadoresConEventosAgrupadosPorEquipo() {
        dadoPartidoConEventosEnDosSets();
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        EstadisticasPartidoDTO estadisticas = gestor.obtenerEstadisticas(partido.getId());

        EstadisticaEquipoDTO local = estadisticas.equipoLocal();
        assertThat(local.jugadores()).hasSize(2);

        EstadisticaJugadorDTO jugador1 = jugadorConId(local.jugadores(), jugador.getId());
        assertThat(jugador1.nombre()).isEqualTo("Jugador");
        assertThat(jugador1.apellido()).isEqualTo("Test");
        assertThat(jugador1.valores().ataques()).isEqualTo(26);
        assertThat(jugador1.valores().saques()).isEqualTo(1);
        assertThat(jugador1.valores().puntosJugados()).isZero();
        assertThat(jugador1.valores().errores()).isZero();
        assertThat(jugador1.valores().puntos()).isEqualTo(27);
        assertThat(jugador1.valores().ataquePorcentaje()).isEqualTo(96);

        EstadisticaJugadorDTO jugador2 = jugadorConId(local.jugadores(), jugadorLocalDos.getId());
        assertThat(jugador2.nombre()).isEqualTo("Jugador");
        assertThat(jugador2.apellido()).isEqualTo("LocalDos");
        assertThat(jugador2.valores().bloqueos()).isEqualTo(1);
        assertThat(jugador2.valores().erroresNoForzados()).isEqualTo(1);
        assertThat(jugador2.valores().erroresSaque()).isEqualTo(1);
        assertThat(jugador2.valores().errores()).isEqualTo(2);
        assertThat(jugador2.valores().puntos()).isEqualTo(1);
        assertThat(jugador2.valores().ataquePorcentaje()).isZero();

        assertThat(estadisticas.equipoVisitante().jugadores()).hasSize(1);
        EstadisticaJugadorDTO visitante = estadisticas.equipoVisitante().jugadores().getFirst();
        assertThat(visitante.jugadorId()).isEqualTo(jugadorVisitante.getId());
        assertThat(visitante.nombre()).isEqualTo("Jugador");
        assertThat(visitante.apellido()).isEqualTo("Visitante");
        assertThat(visitante.valores().ataques()).isEqualTo(1);
        assertThat(visitante.valores().recepciones()).isEqualTo(1);
        assertThat(visitante.valores().puntos()).isEqualTo(1);
        assertThat(visitante.valores().ataquePorcentaje()).isEqualTo(100);
    }

    @Test
    void obtenerEstadisticasDesglosaTodosLosSetsEnOrdenIncluidoElActual() {
        dadoPartidoConEventosEnDosSets();
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        EstadisticasPartidoDTO estadisticas = gestor.obtenerEstadisticas(partido.getId());

        assertThat(estadisticas.sets()).hasSize(2);

        EstadisticaSetDTO set1 = estadisticas.sets().getFirst();
        assertThat(set1.numeroSet()).isEqualTo(1);
        assertThat(set1.esTieBreak()).isFalse();
        assertThat(set1.estado()).isEqualTo("FINALIZADO");
        assertThat(set1.equipoLocal().equipoId()).isEqualTo(equipoLocal.getId());
        assertThat(set1.equipoLocal().totales().ataques()).isEqualTo(25);
        assertThat(set1.equipoLocal().totales().puntos()).isEqualTo(25);
        assertThat(set1.equipoLocal().totales().ataquePorcentaje()).isEqualTo(100);
        assertThat(set1.equipoLocal().jugadores()).hasSize(1);
        assertThat(set1.equipoLocal().jugadores().getFirst().jugadorId()).isEqualTo(jugador.getId());
        assertThat(set1.equipoLocal().jugadores().getFirst().valores().ataques()).isEqualTo(25);
        assertThat(set1.equipoVisitante().equipoId()).isEqualTo(equipoVisitante.getId());
        assertValoresEnCero(set1.equipoVisitante().totales());
        assertThat(set1.equipoVisitante().jugadores()).isEmpty();

        EstadisticaSetDTO set2 = estadisticas.sets().getLast();
        assertThat(set2.numeroSet()).isEqualTo(2);
        assertThat(set2.esTieBreak()).isFalse();
        assertThat(set2.estado()).isEqualTo("EN_CURSO");
        assertThat(set2.equipoLocal().totales().ataques()).isEqualTo(1);
        assertThat(set2.equipoLocal().totales().bloqueos()).isEqualTo(1);
        assertThat(set2.equipoLocal().totales().saques()).isEqualTo(1);
        assertThat(set2.equipoLocal().totales().puntosJugados()).isZero();
        assertThat(set2.equipoLocal().totales().errores()).isEqualTo(2);
        assertThat(set2.equipoLocal().totales().puntos()).isEqualTo(3);
        assertThat(set2.equipoLocal().totales().ataquePorcentaje()).isEqualTo(33);
        assertThat(set2.equipoLocal().jugadores()).hasSize(2);
        assertThat(set2.equipoVisitante().totales().ataques()).isEqualTo(1);
        assertThat(set2.equipoVisitante().totales().recepciones()).isEqualTo(1);
        assertThat(set2.equipoVisitante().jugadores()).hasSize(1);
    }

    @Test
    void obtenerEstadisticasSinEventosDevuelveTotalesEnCeroYJugadoresVacios() {
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        EstadisticasPartidoDTO estadisticas = gestor.obtenerEstadisticas(partido.getId());

        assertThat(estadisticas.partidoId()).isEqualTo(partido.getId());
        assertThat(estadisticas.equipoLocal().equipoId()).isEqualTo(equipoLocal.getId());
        assertThat(estadisticas.equipoLocal().nombre()).isEqualTo("Club Local");
        assertValoresEnCero(estadisticas.equipoLocal().totales());
        assertThat(estadisticas.equipoLocal().jugadores()).isEmpty();
        assertThat(estadisticas.equipoVisitante().equipoId()).isEqualTo(equipoVisitante.getId());
        assertValoresEnCero(estadisticas.equipoVisitante().totales());
        assertThat(estadisticas.equipoVisitante().jugadores()).isEmpty();
        assertThat(estadisticas.sets()).isEmpty();
    }

    @Test
    void obtenerEstadisticasInexistenteLanzaRecursoNoEncontrado() {
        UUID partidoId = UUID.randomUUID();
        when(partidoRepo.buscarPorId(partidoId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.obtenerEstadisticas(partidoId))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Partido no encontrado: " + partidoId);
    }

    @Test
    void obtenerPizarraIncluyeLasMismasEstadisticasQueObtenerEstadisticas() {
        dadoPartidoConEventosEnDosSets();
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        assertThat(gestor.obtenerPizarra(partido.getId()).estadisticas())
                .isEqualTo(gestor.obtenerEstadisticas(partido.getId()));
    }

    @Test
    void obtenerPizarraInexistenteLanzaRecursoNoEncontrado() {
        UUID partidoId = UUID.randomUUID();
        when(partidoRepo.buscarPorId(partidoId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> gestor.obtenerPizarra(partidoId))
                .isInstanceOf(RecursoNoEncontradoException.class)
                .hasMessage("Partido no encontrado: " + partidoId);
    }

    @Test
    void obtenerPizarraSinSetsDevuelveCamposNulosYEventosVacios() {
        when(partidoRepo.buscarPorId(partido.getId())).thenReturn(Optional.of(partido));

        PizarraEnVivoDTO pizarra = gestor.obtenerPizarra(partido.getId());

        assertThat(pizarra.setActual()).isNull();
        assertThat(pizarra.estadoSet()).isNull();
        assertThat(pizarra.equipoSaqueId()).isNull();
        assertThat(pizarra.ultimosEventos()).isEmpty();
        assertThat(pizarra.estadoPartido()).isEqualTo("PROGRAMADO");
    }
}
