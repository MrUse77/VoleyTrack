package com.mrusedev.voleytrack.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EquipoTest {

    private static final LocalDate NACIMIENTO = LocalDate.of(2000, 1, 1);

    private static Jugador jugador(String nombre, int dorsal) {
        return new Jugador(UUID.randomUUID(), nombre, "Perez", NACIMIENTO, dorsal, Posicion.PUNTA_RECEPTOR);
    }

    private static Equipo equipo() {
        return new Equipo(UUID.randomUUID(), "Club Local", "Entrenador");
    }

    @Test
    void agregaUnJugadorConDorsalLibre() {
        Equipo equipo = equipo();

        assertThat(equipo.agregarJugador(jugador("Ana", 7))).isEqualTo(ResultadoAsignacion.OK);
        assertThat(equipo.getJugadores()).hasSize(1);
    }

    @Test
    void rechazaUnDorsalYaTomadoEnElEquipo() {
        Equipo equipo = equipo();
        equipo.agregarJugador(jugador("Ana", 7));

        assertThat(equipo.agregarJugador(jugador("Beto", 7)))
                .isEqualTo(ResultadoAsignacion.DORSAL_DUPLICADO);
        assertThat(equipo.getJugadores()).hasSize(1);
    }

    @Test
    void noAgregaDosVecesAlMismoJugador() {
        Equipo equipo = equipo();
        Jugador ana = jugador("Ana", 7);

        assertThat(equipo.agregarJugador(ana)).isEqualTo(ResultadoAsignacion.OK);
        assertThat(equipo.agregarJugador(ana)).isEqualTo(ResultadoAsignacion.YA_EN_EL_PLANTEL);
        assertThat(equipo.getJugadores()).hasSize(1);
    }

    @Test
    void unJugadorDesactivadoLiberaSuDorsal() {
        Equipo equipo = equipo();
        Jugador dadoDeBaja = jugador("Ana", 7);
        equipo.agregarJugador(dadoDeBaja);
        dadoDeBaja.desactivar();

        assertThat(equipo.agregarJugador(jugador("Beto", 7))).isEqualTo(ResultadoAsignacion.OK);
    }

    @Test
    void rehidratarNoAplicaLasInvariantesDelAlta() {
        Equipo equipo = equipo();
        equipo.rehidratarJugador(jugador("Ana", 7));
        equipo.rehidratarJugador(jugador("Beto", 7));

        assertThat(equipo.getJugadores()).hasSize(2);
    }
    @Test
    void noAgregaAlMismoJugadorReconstituido() {
        Equipo equipo = equipo();
        UUID id = UUID.randomUUID();
        equipo.agregarJugador(new Jugador(id, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR));

        Jugador reconstituido = new Jugador(id, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(equipo.agregarJugador(reconstituido)).isEqualTo(ResultadoAsignacion.YA_EN_EL_PLANTEL);
        assertThat(equipo.getJugadores()).hasSize(1);
    } 
}
