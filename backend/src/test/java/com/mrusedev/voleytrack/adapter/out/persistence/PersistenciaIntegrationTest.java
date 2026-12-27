package com.mrusedev.voleytrack.adapter.out.persistence;

import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Sql(scripts = "/schema.sql", executionPhase = Sql.ExecutionPhase.BEFORE_TEST_CLASS)
class PersistenciaIntegrationTest {

    @Autowired
    private JugadorRepositoryPort jugadorRepo;

    @Autowired
    private EquipoRepositoryPort equipoRepo;

    @Test
    void guardarYRecuperarJugador() {
        UUID id = UUID.randomUUID();
        Jugador jugador = new Jugador(id, "Agustín", "Gómez",
                LocalDate.of(1995, 6, 15));

        jugadorRepo.guardar(jugador);

        Optional<Jugador> found = jugadorRepo.buscarPorId(id);
        assertThat(found).isPresent();
        assertThat(found.get().getNombre()).isEqualTo("Agustín");
        assertThat(found.get().getApellido()).isEqualTo("Gómez");
    }

    @Test
    void guardarYRecuperarEquipo() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Voley A", "Entrenador X");

        equipoRepo.guardar(equipo);

        Optional<Equipo> found = equipoRepo.buscarPorId(id);
        assertThat(found).isPresent();
        assertThat(found.get().getNombreClub()).isEqualTo("Club Voley A");
        assertThat(found.get().getEntrenador()).isEqualTo("Entrenador X");
    }

    @Test
    void jugadorDesactivadoSePersisteCorrectamente() {
        UUID id = UUID.randomUUID();
        Jugador jugador = new Jugador(id, "Inactivo", "Test",
                LocalDate.of(2000, 1, 1));
        jugador.desactivar();

        jugadorRepo.guardar(jugador);

        Jugador found = jugadorRepo.buscarPorId(id).orElseThrow();
        assertThat(found.isActivo()).isFalse();
    }

    @Test
    void actualizarEquipoPersisteCambiosSinDuplicarLaFila() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Voley A", "Entrenador X");
        equipoRepo.guardar(equipo);

        equipo.actualizarDatos("Club Voley B", "Entrenador Y");
        equipoRepo.guardar(equipo);

        Equipo found = equipoRepo.buscarPorId(id).orElseThrow();
        assertThat(found.getNombreClub()).isEqualTo("Club Voley B");
        assertThat(found.getEntrenador()).isEqualTo("Entrenador Y");
        long filas = equipoRepo.buscarTodos().stream()
                .filter(e -> e.getId().equals(id))
                .count();
        assertThat(filas).isEqualTo(1);
    }

    @Test
    void actualizarJugadorPersisteCambiosSinDuplicarLaFila() {
        UUID id = UUID.randomUUID();
        Jugador jugador = new Jugador(id, "Agustín", "Gómez",
                LocalDate.of(1995, 6, 15));
        jugadorRepo.guardar(jugador);

        jugador.actualizarDatos("Agustín", "Pérez", LocalDate.of(1996, 7, 16));
        jugadorRepo.guardar(jugador);

        Jugador found = jugadorRepo.buscarPorId(id).orElseThrow();
        assertThat(found.getApellido()).isEqualTo("Pérez");
        assertThat(found.getFechaNacimiento()).isEqualTo(LocalDate.of(1996, 7, 16));
        long filas = jugadorRepo.buscarTodos().stream()
                .filter(j -> j.getId().equals(id))
                .count();
        assertThat(filas).isEqualTo(1);
    }

    @Test
    void equipoDesactivadoSePersisteCorrectamente() {
        UUID id = UUID.randomUUID();
        Equipo equipo = new Equipo(id, "Club Inactivo", "DT");
        equipo.desactivar();

        equipoRepo.guardar(equipo);

        Equipo found = equipoRepo.buscarPorId(id).orElseThrow();
        assertThat(found.isActivo()).isFalse();
    }
}
