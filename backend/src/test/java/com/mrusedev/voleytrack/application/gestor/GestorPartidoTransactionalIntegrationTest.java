package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.out.EstadisticasPartidoDTO;
import com.mrusedev.voleytrack.application.port.in.GestorPizarraPort;
import com.mrusedev.voleytrack.application.port.out.*;
import com.mrusedev.voleytrack.domain.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;

@SpringBootTest
@ActiveProfiles("test")
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class GestorPartidoTransactionalIntegrationTest {

    @Autowired
    private EquipoRepositoryPort equipoRepo;

    @Autowired
    private PartidoRepositoryPort partidoRepo;

    /** Spy over the real repository: reads still hit the DB, but guardar() can be
     *  sabotaged per-test to simulate a DB failure that must roll back the whole
     *  @Transactional unit. */
    @MockitoSpyBean
    private SetRepositoryPort setRepo;

    @Autowired
    private JugadorRepositoryPort jugadorRepo;

    @Autowired
    private GestorPartido gestor;

    /** Puerto de lectura de estadísticas: la proyección se calcula desde los
     *  eventos persistidos, así que tras el rollback debe quedar en cero. */
    @Autowired
    private GestorPizarraPort gestorPizarra;

    /** Replaced with a mock so guardar() throws — simulates a DB failure
     *  that must roll back the entire @Transactional unit. */
    @MockitoBean
    private EventoRepositoryPort eventoRepo;

    private Equipo equipoLocal;
    private Equipo equipoVisitante;
    private Jugador jugador;
    private Partido partido;
    private UUID partidoId;

    @BeforeEach
    void setUp() {
        equipoLocal = new Equipo(UUID.randomUUID(), "Club Local Test", "Entrenador L");
        equipoVisitante = new Equipo(UUID.randomUUID(), "Club Visitante Test", "Entrenador V");
        equipoRepo.guardar(equipoLocal);
        equipoRepo.guardar(equipoVisitante);

        jugador = new Jugador(UUID.randomUUID(), "Jugador", "Test",
                LocalDate.of(2000, 1, 1));
        equipoLocal.agregarJugador(jugador, 10, Posicion.PUNTA_RECEPTOR);
        jugadorRepo.guardar(jugador);

        partidoId = UUID.randomUUID();
        partido = new Partido(partidoId, equipoLocal, equipoVisitante, new CantSets(5));
    }

    @Test
    void confirmarPuntoRollsBackAllStateWhenEventoPersistenceFails() {
        // Arrange: match in progress with a real persisted set
        partido.iniciar();
        partido.iniciarSet().iniciar();
        partidoRepo.guardar(partido);
        setRepo.guardar(partido.getSetActual(), partido.getId());

        // Simulate DB failure on eventoRepo — every guardar() call will throw
        when(eventoRepo.guardar(any(), any()))
                .thenThrow(new RuntimeException("Simulated DB failure"));

        // Act & Assert: the RuntimeException propagates out of @Transactional
        assertThatThrownBy(() ->
                gestor.confirmarPunto(
                            partido.getId(), equipoLocal.getId(), jugador.getId(), "ATAQUE"))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("Simulated DB failure");

        // Verify NO partial state persisted: the transaction must have rolled back
        Partido reloaded = partidoRepo.buscarPorId(partidoId).orElseThrow();
        SetPartido reloadedSet = reloaded.getSetActual();
        assertThat(reloadedSet).isNotNull();

        int puntosLocal = reloadedSet.getMarcador().getPuntos(
                reloadedSet.getMarcador().getLadoLocal());
        int puntosVisitante = reloadedSet.getMarcador().getPuntos(
                reloadedSet.getMarcador().getLadoVisitante());
        assertThat(puntosLocal).isZero();
        assertThat(puntosVisitante).isZero();
        assertThat(reloadedSet.getEventos()).isEmpty();

        // RNF-02: el punto fallido no deja estadísticas parciales proyectadas
        EstadisticasPartidoDTO estadisticas = gestorPizarra.obtenerEstadisticas(partidoId);
        assertThat(estadisticas.equipoLocal().totales().puntos()).isZero();
        assertThat(estadisticas.equipoLocal().totales().ataques()).isZero();
        assertThat(estadisticas.equipoLocal().totales().errores()).isZero();
        assertThat(estadisticas.equipoLocal().jugadores()).isEmpty();
        assertThat(estadisticas.equipoVisitante().totales().puntos()).isZero();
        assertThat(estadisticas.equipoVisitante().totales().ataques()).isZero();
        assertThat(estadisticas.equipoVisitante().totales().errores()).isZero();
        assertThat(estadisticas.equipoVisitante().jugadores()).isEmpty();
    }

    @Test
    void confirmarInicioPartidoRollsBackAllStateWhenSetPersistenceFails() {
        // Arrange: real persisted match PROGRAMADO with a real persisted set PENDIENTE.
        // Stub the spy AFTER persisting so the initial save delegates to the real DB.
        partidoRepo.guardar(partido);
        SetPartido set = partido.iniciarSet();
        UUID setId = set.getId();
        setRepo.guardar(set, partido.getId());

        doThrow(new RuntimeException("fallo persistiendo set"))
                .when(setRepo).guardar(any(SetPartido.class), any(UUID.class));

        // Act & Assert: the failure propagates out of @Transactional
        assertThatThrownBy(() ->
                gestor.confirmarInicioPartido(partidoId, setId))
                .isInstanceOf(RuntimeException.class)
                .hasMessageContaining("fallo persistiendo set");

        // Verify NO partial state persisted: the partido write must have rolled back
        // together with the failed set write.
        Partido reloaded = partidoRepo.buscarPorId(partidoId).orElseThrow();
        assertThat(reloaded.getEstado()).isEqualTo(EstadoPartido.PROGRAMADO);

        SetPartido reloadedSet = setRepo.buscarPorId(setId).orElseThrow();
        assertThat(reloadedSet.getEstado()).isEqualTo(EstadoSet.PENDIENTE);
    }
}
