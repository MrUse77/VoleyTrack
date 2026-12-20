package com.mrusedev.voleytrack.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JugadorTest {

    private static final UUID ID = UUID.randomUUID();
    private static final LocalDate NACIMIENTO = LocalDate.of(2000, 1, 1);

    @Test
    void unJugadorCompletoNaceActivo() {
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(jugador.isActivo()).isTrue();
        assertThat(jugador.getDorsal()).isEqualTo(7);
    }

    @Test
    void rechazaNombreVacio() {
        assertThatThrownBy(() -> new Jugador(ID, " ", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");
    }

    @Test
    void rechazaApellidoNulo() {
        assertThatThrownBy(() -> new Jugador(ID, "Ana", null, NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El apellido del jugador es obligatorio");
    }

    @Test
    void rechazaFechaDeNacimientoNula() {
        assertThatThrownBy(() -> new Jugador(ID, "Ana", "Perez", null, 7, Posicion.PUNTA_RECEPTOR))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La fecha de nacimiento es obligatoria");
    }

    @Test
    void rechazaPosicionNula() {
        assertThatThrownBy(() -> new Jugador(ID, "Ana", "Perez", NACIMIENTO, 7, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La posición del jugador es obligatoria");
    }
    @Test
    void dosInstanciasConElMismoIdSonIguales() {
        Jugador origen = new Jugador(ID, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR);
        Jugador rehidratado = new Jugador(ID, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR);

        assertThat(rehidratado).isEqualTo(origen);
        assertThat(rehidratado.hashCode()).isEqualTo(origen.hashCode());
    }

    @Test
    void dosInstanciasConDistintoIdNoSonIguales() {
        Jugador ana = new Jugador(ID, "Ana", "Perez", NACIMIENTO, 7, Posicion.PUNTA_RECEPTOR);
        Jugador beto = new Jugador(UUID.randomUUID(), "Beto", "Gomez", NACIMIENTO, 8, Posicion.CENTRAL);

        assertThat(beto).isNotEqualTo(ana);
    } 
}
