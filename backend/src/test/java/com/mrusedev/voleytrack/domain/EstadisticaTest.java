package com.mrusedev.voleytrack.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EstadisticaTest {

    private Equipo equipoLocal;
    private Equipo equipoVisitante;
    private Jugador jugador;
    private SetPartido set;
    private Estadistica estadistica;

    @BeforeEach
    void setUp() {
        equipoLocal = new Equipo(UUID.randomUUID(), "Club Local", "Entrenador L");
        equipoVisitante = new Equipo(UUID.randomUUID(), "Club Visitante", "Entrenador V");
        set = new SetPartido(1, false,
                new Lado(TipoLado.LOCAL, equipoLocal),
                new Lado(TipoLado.VISITANTE, equipoVisitante));
        jugador = new Jugador(UUID.randomUUID(), "Juan", "Perez", LocalDate.of(2000, 1, 1));
        estadistica = new Estadistica(jugador, set);
    }

    private void incrementar(TipoFundamento tipoFundamento, int veces) {
        for (int i = 0; i < veces; i++) {
            estadistica.incrementar(tipoFundamento);
        }
    }

    // ── Contadores crudos ──

    @Test
    void incrementarCadaTipoFundamentoActualizaSuContadorCrud() {
        incrementar(TipoFundamento.ATAQUE, 1);
        incrementar(TipoFundamento.BLOQUEO, 1);
        incrementar(TipoFundamento.SAQUE, 1);
        incrementar(TipoFundamento.DEFENSA, 1);
        incrementar(TipoFundamento.RECEPCION, 1);
        incrementar(TipoFundamento.ERROR_NO_FORZADO, 1);
        incrementar(TipoFundamento.ERROR_SAQUE, 1);

        assertThat(estadistica.getAtaques()).isEqualTo(1);
        assertThat(estadistica.getBloqueos()).isEqualTo(1);
        assertThat(estadistica.getSaques()).isEqualTo(1);
        assertThat(estadistica.getDefensas()).isEqualTo(1);
        assertThat(estadistica.getRecepciones()).isEqualTo(1);
        assertThat(estadistica.getErroresNoForzados()).isEqualTo(1);
        assertThat(estadistica.getErroresSaque()).isEqualTo(1);
    }

    // ── getPuntos ──

    @Test
    void getPuntosSumaAtaquesBloqueosYSaquesYExcluyeDefensasRecepcionesYErrores() {
        incrementar(TipoFundamento.ATAQUE, 2);
        incrementar(TipoFundamento.BLOQUEO, 1);
        incrementar(TipoFundamento.SAQUE, 1);
        incrementar(TipoFundamento.DEFENSA, 3);
        incrementar(TipoFundamento.RECEPCION, 2);
        incrementar(TipoFundamento.ERROR_NO_FORZADO, 1);
        incrementar(TipoFundamento.ERROR_SAQUE, 1);

        assertThat(estadistica.getPuntos()).isEqualTo(4);
    }

    // ── getErrores ──

    @Test
    void getErroresSumaErroresNoForzadosYErroresSaque() {
        incrementar(TipoFundamento.ERROR_NO_FORZADO, 2);
        incrementar(TipoFundamento.ERROR_SAQUE, 1);
        incrementar(TipoFundamento.ATAQUE, 1);

        assertThat(estadistica.getErrores()).isEqualTo(3);
    }

    // ── getAtaquePorcentaje ──

    @Test
    void getAtaquePorcentajeSinEventosDevuelveCero() {
        assertThat(estadistica.getAtaquePorcentaje()).isZero();
    }

    @Test
    void getAtaquePorcentajeCalculaAtaquesSobrePuntosRedondeado() {
        incrementar(TipoFundamento.ATAQUE, 2);
        incrementar(TipoFundamento.BLOQUEO, 1);
        incrementar(TipoFundamento.SAQUE, 1);

        // 2 ataques / 4 puntos = 50
        assertThat(estadistica.getAtaquePorcentaje()).isEqualTo(50);
    }

    @Test
    void getAtaquePorcentajeRedondeaAlEnteroMasCercano() {
        incrementar(TipoFundamento.ATAQUE, 1);
        incrementar(TipoFundamento.BLOQUEO, 2);

        // 1 ataque / 3 puntos = 33.33 → 33
        assertThat(estadistica.getAtaquePorcentaje()).isEqualTo(33);
    }

    @Test
    void getAtaquePorcentajeSinAtaquesDevuelveCeroAunqueHayaOtrosEventos() {
        incrementar(TipoFundamento.BLOQUEO, 1);
        incrementar(TipoFundamento.SAQUE, 1);
        incrementar(TipoFundamento.ERROR_NO_FORZADO, 1);
        incrementar(TipoFundamento.ERROR_SAQUE, 1);

        assertThat(estadistica.getPuntos()).isEqualTo(2);
        assertThat(estadistica.getAtaquePorcentaje()).isZero();
    }
}
