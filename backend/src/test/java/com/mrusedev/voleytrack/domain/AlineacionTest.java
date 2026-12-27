package com.mrusedev.voleytrack.domain;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AlineacionTest {

    private Equipo equipo;
    private Jugador titular1, titular2, titular3, titular4, titular5, titular6;
    private Jugador libero;

    @BeforeEach
    void setUp() {
        equipo = new Equipo(UUID.randomUUID(), "Club A", "Entrenador A");
        titular1 = crearJugador("T1");
        titular2 = crearJugador("T2");
        titular3 = crearJugador("T3");
        titular4 = crearJugador("T4");
        titular5 = crearJugador("T5");
        titular6 = crearJugador("T6");
        libero = crearJugador("L1");
    }

    // ── RF-8: Selección de alineación ──

    @Test
    void alineacionSeCreaVaciaParaUnEquipo() {
        Alineacion alineacion = new Alineacion(equipo);

        assertThat(alineacion.getEquipo()).isEqualTo(equipo);
        assertThat(alineacion.getJugadoresEnCancha()).isEmpty();
    }

    @Test
    void agregarJugadorTitularALaAlineacion() {
        Alineacion alineacion = new Alineacion(equipo);
        alineacion.agregarJugador(titular1, 1, true);

        assertThat(alineacion.getJugadoresEnCancha()).hasSize(1);
        AlineacionJugador aj = alineacion.getJugadoresEnCancha().get(0);
        assertThat(aj.getJugador()).isEqualTo(titular1);
        assertThat(aj.getPosicion()).isEqualTo(1);
        assertThat(aj.isEsTitular()).isTrue();
    }

    @Test
    void alineacionCompletaConSeisTitularesYUnLibero() {
        Alineacion alineacion = new Alineacion(equipo);

        alineacion.agregarJugador(titular1, 1, true);
        alineacion.agregarJugador(titular2, 2, true);
        alineacion.agregarJugador(titular3, 3, true);
        alineacion.agregarJugador(titular4, 4, true);
        alineacion.agregarJugador(titular5, 5, true);
        alineacion.agregarJugador(titular6, 6, true);
        alineacion.agregarJugador(libero, 7, false);

        assertThat(alineacion.getJugadoresEnCancha()).hasSize(7);
    }

    @Test
    void getJugadorEnPosicionDevuelveJugadorCorrecto() {
        Alineacion alineacion = new Alineacion(equipo);
        alineacion.agregarJugador(titular1, 1, true);
        alineacion.agregarJugador(titular4, 4, true);

        assertThat(alineacion.getJugadorEnPosicion(1).getJugador()).isEqualTo(titular1);
        assertThat(alineacion.getJugadorEnPosicion(4).getJugador()).isEqualTo(titular4);
        assertThat(alineacion.getJugadorEnPosicion(3)).isNull();
    }

    // ── Equipo y Jugador ──

    @Test
    void equipoPuedeAgregarYListarJugadores() {
        Equipo e = new Equipo(UUID.randomUUID(), "Club", "Entrenador");
        Jugador j = crearJugador("Nuevo");

        e.agregarJugador(j, 10, Posicion.CENTRAL);

        assertThat(e.getJugadores()).contains(j);
        assertThat(e.getJugadoresActivos()).contains(j);
    }

    @Test
    void jugadorDesactivadoNoApareceEnActivos() {
        Equipo e = new Equipo(UUID.randomUUID(), "Club", "Entrenador");
        Jugador j = crearJugador("Inactivo");
        e.agregarJugador(j, 10, Posicion.CENTRAL);

        j.desactivar();

        assertThat(e.getJugadores()).contains(j);          // sigue en la lista completa
        assertThat(e.getJugadoresActivos()).doesNotContain(j); // pero no en activos
    }

    @Test
    void jugadorSeCreaActivoPorDefecto() {
        Jugador j = crearJugador("Nuevo");
        assertThat(j.isActivo()).isTrue();
    }

    @Test
    void removerJugadorDeEquipo() {
        Equipo e = new Equipo(UUID.randomUUID(), "Club", "Entrenador");
        Jugador j = crearJugador("Sale");
        e.agregarJugador(j, 10, Posicion.CENTRAL);

        e.removerJugador(j);

        assertThat(e.getJugadores()).doesNotContain(j);
    }

    // ── MiembroPlantel ──

    @Test
    void miembroPlantelVinculaJugadorDorsalYPosicion() {
        MiembroPlantel miembro = new MiembroPlantel(titular1, 1, Posicion.ARMADOR);

        assertThat(miembro.jugador()).isEqualTo(titular1);
        assertThat(miembro.dorsal()).isEqualTo(1);
        assertThat(miembro.posicion()).isEqualTo(Posicion.ARMADOR);
    }

    @Test
    void miembroPlantelRechazaDorsalNoPositivo() {
        assertThatThrownBy(() -> new MiembroPlantel(titular1, 0, Posicion.ARMADOR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El dorsal debe ser mayor a 0");
    }

    @Test
    void miembroPlantelRechazaPosicionNula() {
        assertThatThrownBy(() -> new MiembroPlantel(titular1, 1, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La posición del jugador es obligatoria");
    }

    // ── helpers ──

    private Jugador crearJugador(String nombre) {
        return new Jugador(UUID.randomUUID(), nombre, "Apellido",
                LocalDate.of(2000, 1, 1));
    }
}
