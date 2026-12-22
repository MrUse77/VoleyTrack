package com.mrusedev.voleytrack.domain;

/**
 * Pertenencia de un jugador a un equipo. Dorsal y posición son parte de la membresía: un mismo
 * jugador puede tener número y rol distintos en equipos distintos.
 */
public record MiembroPlantel(Jugador jugador, int dorsal, Posicion posicion) {

    public MiembroPlantel {
        if (jugador == null) {
            throw new IllegalArgumentException("El jugador del miembro del plantel es obligatorio");
        }
        if (dorsal <= 0) {
            throw new IllegalArgumentException("El dorsal debe ser mayor a 0");
        }
        if (posicion == null) {
            throw new IllegalArgumentException("La posición del jugador es obligatoria");
        }
    }
}
