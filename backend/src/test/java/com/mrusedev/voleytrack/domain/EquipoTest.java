package com.mrusedev.voleytrack.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EquipoTest {

    private static final LocalDate NACIMIENTO = LocalDate.of(2000, 1, 1);

    private static Jugador jugador(String nombre) {
        return new Jugador(UUID.randomUUID(), nombre, "Perez", NACIMIENTO);
    }

    private static Equipo equipo() {
        return new Equipo(UUID.randomUUID(), "Club Local", "Entrenador");
    }

    @Test
    void agregaUnJugadorConDorsalLibre() {
        Equipo equipo = equipo();

        assertThat(equipo.agregarJugador(jugador("Ana"), 7, Posicion.PUNTA_RECEPTOR))
                .isEqualTo(ResultadoAsignacion.OK);
        assertThat(equipo.getJugadores()).hasSize(1);
        assertThat(equipo.dorsalDe(equipo.getJugadores().getFirst())).isEqualTo(7);
        assertThat(equipo.getMiembros().getFirst().posicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
    }

    @Test
    void rechazaUnDorsalYaTomadoEnElEquipo() {
        Equipo equipo = equipo();
        equipo.agregarJugador(jugador("Ana"), 7, Posicion.PUNTA_RECEPTOR);

        assertThat(equipo.agregarJugador(jugador("Beto"), 7, Posicion.CENTRAL))
                .isEqualTo(ResultadoAsignacion.DORSAL_DUPLICADO);
        assertThat(equipo.getJugadores()).hasSize(1);
    }

    @Test
    void noAgregaDosVecesAlMismoJugador() {
        Equipo equipo = equipo();
        Jugador ana = jugador("Ana");

        assertThat(equipo.agregarJugador(ana, 7, Posicion.PUNTA_RECEPTOR))
                .isEqualTo(ResultadoAsignacion.OK);
        assertThat(equipo.agregarJugador(ana, 8, Posicion.LIBERO))
                .isEqualTo(ResultadoAsignacion.YA_EN_EL_PLANTEL);
        assertThat(equipo.getJugadores()).hasSize(1);
    }

    @Test
    void unJugadorDesactivadoLiberaSuDorsal() {
        Equipo equipo = equipo();
        Jugador dadoDeBaja = jugador("Ana");
        equipo.agregarJugador(dadoDeBaja, 7, Posicion.PUNTA_RECEPTOR);
        dadoDeBaja.desactivar();

        assertThat(equipo.agregarJugador(jugador("Beto"), 7, Posicion.CENTRAL))
                .isEqualTo(ResultadoAsignacion.OK);
    }

    @Test
    void rehidratarNoAplicaLasInvariantesDelAlta() {
        Equipo equipo = equipo();
        equipo.rehidratarJugador(jugador("Ana"), 7, Posicion.PUNTA_RECEPTOR);
        equipo.rehidratarJugador(jugador("Beto"), 7, Posicion.CENTRAL);

        assertThat(equipo.getMiembros()).hasSize(2);
    }

    @Test
    void noAgregaAlMismoJugadorReconstituido() {
        Equipo equipo = equipo();
        UUID id = UUID.randomUUID();
        equipo.agregarJugador(
                new Jugador(id, "Ana", "Perez", NACIMIENTO), 7, Posicion.PUNTA_RECEPTOR);

        Jugador reconstituido = new Jugador(id, "Ana", "Perez", NACIMIENTO);

        assertThat(equipo.agregarJugador(reconstituido, 8, Posicion.LIBERO))
                .isEqualTo(ResultadoAsignacion.YA_EN_EL_PLANTEL);
        assertThat(equipo.getMiembros()).hasSize(1);
    }

    @Test
    void actualizarMiembroCambiaDorsalYPosicion() {
        Equipo equipo = equipo();
        Jugador ana = jugador("Ana");
        equipo.agregarJugador(ana, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(equipo.actualizarMiembro(ana, 9, Posicion.LIBERO))
                .isEqualTo(ResultadoAsignacion.OK);
        assertThat(equipo.dorsalDe(ana)).isEqualTo(9);
        assertThat(equipo.getMiembros().getFirst().posicion()).isEqualTo(Posicion.LIBERO);
    }

    @Test
    void actualizarMiembroRechazaUnDorsalOcupadoPorOtroJugadorActivo() {
        Equipo equipo = equipo();
        Jugador ana = jugador("Ana");
        Jugador beto = jugador("Beto");
        equipo.agregarJugador(ana, 7, Posicion.PUNTA_RECEPTOR);
        equipo.agregarJugador(beto, 9, Posicion.CENTRAL);

        assertThat(equipo.actualizarMiembro(ana, 9, Posicion.LIBERO))
                .isEqualTo(ResultadoAsignacion.DORSAL_DUPLICADO);
        assertThat(equipo.dorsalDe(ana)).isEqualTo(7);
        assertThat(equipo.getMiembros().getFirst().posicion()).isEqualTo(Posicion.PUNTA_RECEPTOR);
    }

    @Test
    void actualizarMiembroRechazaJugadorQueNoPerteneceAlEquipo() {
        Equipo equipo = equipo();

        assertThatThrownBy(() -> equipo.actualizarMiembro(jugador("Ana"), 7, Posicion.LIBERO))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void actualizarDatosCambiaNombreYEntrenador() {
        Equipo equipo = equipo();

        equipo.actualizarDatos("Club Nuevo", "Entrenador Nuevo");

        assertThat(equipo.getNombreClub()).isEqualTo("Club Nuevo");
        assertThat(equipo.getEntrenador()).isEqualTo("Entrenador Nuevo");
        assertThat(equipo.isActivo()).isTrue();
    }

    @Test
    void actualizarDatosRechazaNombreVacioSinModificarElEquipo() {
        Equipo equipo = equipo();

        assertThatThrownBy(() -> equipo.actualizarDatos(" ", "DT"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del club es obligatorio");

        assertThat(equipo.getNombreClub()).isEqualTo("Club Local");
    }

    @Test
    void elConstructorRechazaNombreVacioONulo() {
        assertThatThrownBy(() -> new Equipo(UUID.randomUUID(), " ", "DT"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del club es obligatorio");
        assertThatThrownBy(() -> new Equipo(UUID.randomUUID(), null, "DT"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del club es obligatorio");
    }

    @Test
    void desactivarMarcaAlEquipoComoInactivo() {
        Equipo equipo = equipo();

        equipo.desactivar();

        assertThat(equipo.isActivo()).isFalse();
    }
}
