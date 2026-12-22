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
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO);

        assertThat(jugador.isActivo()).isTrue();
        assertThat(jugador.getFechaNacimiento()).isEqualTo(NACIMIENTO);
    }

    @Test
    void rechazaNombreVacio() {
        assertThatThrownBy(() -> new Jugador(ID, " ", "Perez", NACIMIENTO))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");
    }

    @Test
    void rechazaApellidoNulo() {
        assertThatThrownBy(() -> new Jugador(ID, "Ana", null, NACIMIENTO))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El apellido del jugador es obligatorio");
    }

    @Test
    void rechazaFechaDeNacimientoNula() {
        assertThatThrownBy(() -> new Jugador(ID, "Ana", "Perez", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("La fecha de nacimiento es obligatoria");
    }

    @Test
    void dosInstanciasConElMismoIdSonIguales() {
        Jugador origen = new Jugador(ID, "Ana", "Perez", NACIMIENTO);
        Jugador rehidratado = new Jugador(ID, "Ana", "Perez", NACIMIENTO);

        assertThat(rehidratado).isEqualTo(origen);
        assertThat(rehidratado.hashCode()).isEqualTo(origen.hashCode());
    }

    @Test
    void dosInstanciasConDistintoIdNoSonIguales() {
        Jugador ana = new Jugador(ID, "Ana", "Perez", NACIMIENTO);
        Jugador beto = new Jugador(UUID.randomUUID(), "Beto", "Gomez", NACIMIENTO);

        assertThat(beto).isNotEqualTo(ana);
    }

    @Test
    void actualizarDatosCambiaLosDatosDelJugador() {
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO);

        jugador.actualizarDatos("Ana María", "Gomez", LocalDate.of(2001, 2, 2));

        assertThat(jugador.getNombre()).isEqualTo("Ana María");
        assertThat(jugador.getApellido()).isEqualTo("Gomez");
        assertThat(jugador.getFechaNacimiento()).isEqualTo(LocalDate.of(2001, 2, 2));
        assertThat(jugador.isActivo()).isTrue();
    }

    @Test
    void actualizarDatosRechazaNombreVacioSinModificarElJugador() {
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO);

        assertThatThrownBy(() -> jugador.actualizarDatos(" ", "Gomez", NACIMIENTO))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("El nombre del jugador es obligatorio");

        assertThat(jugador.getNombre()).isEqualTo("Ana");
        assertThat(jugador.getApellido()).isEqualTo("Perez");
    }

    @Test
    void desactivarMarcaAlJugadorComoInactivo() {
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO);

        jugador.desactivar();

        assertThat(jugador.isActivo()).isFalse();
    }

    @Test
    void activarReactivaAlJugador() {
        Jugador jugador = new Jugador(ID, "Ana", "Perez", NACIMIENTO);
        jugador.desactivar();

        jugador.activar();

        assertThat(jugador.isActivo()).isTrue();
    }
}
