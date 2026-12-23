package com.mrusedev.voleytrack.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.MiembroPlantel;
import com.mrusedev.voleytrack.domain.Posicion;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;

@SpringBootTest
@ActiveProfiles("test")
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class PlantelPersistenciaIntegrationTest {

    @Autowired private PlantelRepositoryPort plantelRepo;
    @Autowired private EquipoRepositoryPort equipoRepo;
    @Autowired private JugadorRepositoryPort jugadorRepo;
    @Autowired private JdbcTemplate jdbc;

    private UUID equipoId;
    private UUID jugadorId;

    @BeforeEach
    void setUp() {
        Equipo equipo = equipoRepo.guardar(new Equipo(UUID.randomUUID(), "Club Plantel", "DT"));
        Jugador jugador =
                jugadorRepo.guardar(
                        new Jugador(
                                UUID.randomUUID(),
                                "Ana",
                                "Perez",
                                LocalDate.of(2000, 1, 1)));
        equipoId = equipo.getId();
        jugadorId = jugador.getId();
    }

    private int filas() {
        Integer total =
                jdbc.queryForObject(
                        "SELECT COUNT(*) FROM miembro_plantel WHERE equipo_id = ? AND jugador_id = ?",
                        Integer.class,
                        equipoId,
                        jugadorId);
        return total == null ? 0 : total;
    }

    private boolean activa() {
        Boolean activa =
                jdbc.queryForObject(
                        "SELECT activo FROM miembro_plantel WHERE equipo_id = ? AND jugador_id = ?",
                        Boolean.class,
                        equipoId,
                        jugadorId);
        return Boolean.TRUE.equals(activa);
    }

    private int dorsal() {
        Integer dorsal =
                jdbc.queryForObject(
                        "SELECT dorsal FROM miembro_plantel WHERE equipo_id = ? AND jugador_id = ?",
                        Integer.class,
                        equipoId,
                        jugadorId);
        return dorsal == null ? 0 : dorsal;
    }

    private String posicion() {
        return jdbc.queryForObject(
                "SELECT posicion FROM miembro_plantel WHERE equipo_id = ? AND jugador_id = ?",
                String.class,
                equipoId,
                jugadorId);
    }

    @Test
    void asignarCreaLaMembresiaConSuDorsalYPosicion() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
        assertThat(dorsal()).isEqualTo(7);
        assertThat(posicion()).isEqualTo("PUNTA_RECEPTOR");
    }

    @Test
    void asignarDosVecesNoDuplicaLaFila() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
        assertThat(dorsal()).isEqualTo(7);
        assertThat(posicion()).isEqualTo("PUNTA_RECEPTOR");
    }

    @Test
    void desasignarYVolverAAsignarReactivaLaMismaFilaConLosNuevosDatos() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        plantelRepo.desasignar(equipoId, jugadorId);
        assertThat(activa()).isFalse();

        plantelRepo.asignar(equipoId, jugadorId, 9, Posicion.LIBERO);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
        assertThat(dorsal()).isEqualTo(9);
        assertThat(posicion()).isEqualTo("LIBERO");
    }

    @Test
    void actualizarMiembroActualizaDorsalYPosicionDeLaMembresiaActiva() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);

        plantelRepo.actualizarMiembro(equipoId, jugadorId, 10, Posicion.CENTRAL);

        assertThat(dorsal()).isEqualTo(10);
        assertThat(posicion()).isEqualTo("CENTRAL");
    }

    @Test
    void actualizarMiembroDeUnaMembresiaInexistenteLanzaError() {
        assertThatThrownBy(
                        () -> plantelRepo.actualizarMiembro(
                                equipoId, jugadorId, 10, Posicion.CENTRAL))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void listarActivosPorEquipoDevuelveLosMiembrosConSuDorsalYPosicion() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);

        List<MiembroPlantel> miembros = plantelRepo.listarActivosPorEquipo(equipoId);

        assertThat(miembros).hasSize(1);
        assertThat(miembros.getFirst().jugador().getId()).isEqualTo(jugadorId);
        assertThat(miembros.getFirst().dorsal()).isEqualTo(7);
        assertThat(miembros.getFirst().posicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
    }

    @Test
    void listarActivosPorEquipoNoIncluyeMembresiasDesasignadas() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        plantelRepo.desasignar(equipoId, jugadorId);

        assertThat(plantelRepo.listarActivosPorEquipo(equipoId)).isEmpty();
    }

    @Test
    void unJugadorDesactivadoNoApareceEnElPlantelRehidratado() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        Jugador jugador = jugadorRepo.buscarPorId(jugadorId).orElseThrow();
        jugador.desactivar();
        jugadorRepo.guardar(jugador);

        Equipo equipo = equipoRepo.buscarPorId(equipoId).orElseThrow();

        assertThat(equipo.getMiembrosActivos()).isEmpty();
    }

    @Test
    void elEquipoRehidrataElMiembroConDorsalYPosicion() {
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);

        Equipo equipo = equipoRepo.buscarPorId(equipoId).orElseThrow();

        assertThat(equipo.getMiembros()).hasSize(1);
        assertThat(equipo.getMiembros().getFirst().dorsal()).isEqualTo(7);
        assertThat(equipo.getMiembros().getFirst().posicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
    }

    @Test
    void unJugadorPuedeTenerDorsalYPosicionDistintosEnDosEquipos() {
        Equipo otro = equipoRepo.guardar(new Equipo(UUID.randomUUID(), "Club Otro", "DT2"));
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        plantelRepo.asignar(otro.getId(), jugadorId, 9, Posicion.LIBERO);

        MiembroPlantel primero = plantelRepo.listarActivosPorEquipo(equipoId).getFirst();
        MiembroPlantel segundo = plantelRepo.listarActivosPorEquipo(otro.getId()).getFirst();
        assertThat(primero.dorsal()).isEqualTo(7);
        assertThat(primero.posicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
        assertThat(segundo.dorsal()).isEqualTo(9);
        assertThat(segundo.posicion()).isEqualTo(Posicion.LIBERO);
    }

    @Test
    void actualizarMiembroDeUnEquipoNoAfectaAlOtroEquipo() {
        Equipo otro = equipoRepo.guardar(new Equipo(UUID.randomUUID(), "Club Otro", "DT2"));
        plantelRepo.asignar(equipoId, jugadorId, 7, Posicion.PUNTA_RECEPTOR);
        plantelRepo.asignar(otro.getId(), jugadorId, 9, Posicion.LIBERO);

        plantelRepo.actualizarMiembro(equipoId, jugadorId, 10, Posicion.CENTRAL);

        MiembroPlantel primero = plantelRepo.listarActivosPorEquipo(equipoId).getFirst();
        MiembroPlantel segundo = plantelRepo.listarActivosPorEquipo(otro.getId()).getFirst();
        assertThat(primero.dorsal()).isEqualTo(10);
        assertThat(primero.posicion()).isEqualTo(Posicion.CENTRAL);
        assertThat(segundo.dorsal()).isEqualTo(9);
        assertThat(segundo.posicion()).isEqualTo(Posicion.LIBERO);
    }
}
