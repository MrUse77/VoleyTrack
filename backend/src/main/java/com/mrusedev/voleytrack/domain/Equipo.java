package com.mrusedev.voleytrack.domain;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

public class Equipo {
    private final UUID id;
    private String nombreClub;
    private String entrenador;
    private boolean activo;
    private final List<Jugador> jugadores;

    public Equipo(UUID id, String nombreClub, String entrenador) {
        this.id = id;
        this.nombreClub = nombreClub;
        this.entrenador = entrenador;
        this.activo = true;
        this.jugadores = new ArrayList<>();
    }

    public UUID getId() { return id; }

    public String getNombreClub() { return nombreClub; }

    public String getEntrenador() { return entrenador; }

    public boolean isActivo() { return activo; }

    public List<Jugador> getJugadores() {
        return Collections.unmodifiableList(jugadores);
    }

    public List<Jugador> getJugadoresActivos() {
        return jugadores.stream()
                .filter(Jugador::isActivo)
                .toList();
    }

    /**
     * Suma un jugador al plantel validando la regla del CU-11: un dorsal no se repite entre los
     * jugadores activos del equipo. Devuelve el motivo cuando no lo agrega.
     */
    public ResultadoAsignacion agregarJugador(Jugador jugador) {
        if (jugadores.contains(jugador)) {
            return ResultadoAsignacion.YA_EN_EL_PLANTEL;
        }
        boolean dorsalTomado =
                jugadores.stream()
                        .filter(Jugador::isActivo)
                        .anyMatch(j -> j.getDorsal() == jugador.getDorsal());
        if (dorsalTomado) {
            return ResultadoAsignacion.DORSAL_DUPLICADO;
        }
        jugadores.add(jugador);
        return ResultadoAsignacion.OK;
    }

    /** Rehidratación desde persistencia: agrega sin aplicar invariantes del alta. */
    public void rehidratarJugador(Jugador jugador) {
        if (!jugadores.contains(jugador)) {
            jugadores.add(jugador);
        }
    }

    public void removerJugador(Jugador jugador) {
        jugadores.remove(jugador);
    }

    public void desactivar() {
        this.activo = false;
    }

    
    /**
     * Identity by persisted id only. Domain entities survive rehydration as
     * fresh instances, so set/alignment lookups must not rely on object identity.
     */
    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Equipo otro)) return false;
        return id != null && id.equals(otro.id);
    }

    @Override
    public int hashCode() {
        return id != null ? id.hashCode() : 0;
    }
}
