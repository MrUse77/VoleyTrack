package com.mrusedev.voleytrack.adapter.out.persistence;

import static org.assertj.core.api.Assertions.assertThat;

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
                                LocalDate.of(2000, 1, 1),
                                7,
                                Posicion.PUNTA_RECEPTOR));
        equipoId = equipo.getId();
        jugadorId = jugador.getId();
    }

    private int filas() {
        Integer total =
                jdbc.queryForObject(
                        "SELECT COUNT(*) FROM plantel WHERE equipo_id = ? AND jugador_id = ?",
                        Integer.class,
                        equipoId,
                        jugadorId);
        return total == null ? 0 : total;
    }

    private boolean activa() {
        Boolean activa =
                jdbc.queryForObject(
                        "SELECT activo FROM plantel WHERE equipo_id = ? AND jugador_id = ?",
                        Boolean.class,
                        equipoId,
                        jugadorId);
        return Boolean.TRUE.equals(activa);
    }

    @Test
    void asignarCreaLaMembresia() {
        plantelRepo.asignar(equipoId, jugadorId);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
    }

    @Test
    void asignarDosVecesNoDuplicaLaFila() {
        plantelRepo.asignar(equipoId, jugadorId);
        plantelRepo.asignar(equipoId, jugadorId);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
    }

    @Test
    void desasignarYVolverAAsignarReactivaLaMismaFila() {
        plantelRepo.asignar(equipoId, jugadorId);
        plantelRepo.desasignar(equipoId, jugadorId);
        assertThat(activa()).isFalse();

        plantelRepo.asignar(equipoId, jugadorId);

        assertThat(filas()).isEqualTo(1);
        assertThat(activa()).isTrue();
    }
}
