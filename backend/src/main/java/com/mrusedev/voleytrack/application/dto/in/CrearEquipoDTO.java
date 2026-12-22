package com.mrusedev.voleytrack.application.dto.in;

import java.util.List;

/** CU-08: el equipo y sus jugadores se crean en una sola operación. */
public record CrearEquipoDTO(
        String nombreClub, String entrenador, List<CrearJugadorEnEquipoDTO> jugadores) {}
