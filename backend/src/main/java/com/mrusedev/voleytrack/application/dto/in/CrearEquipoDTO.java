package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** CU-08: el equipo y sus jugadores se crean en una sola operación. */
public record CrearEquipoDTO(
        @NotBlank String nombreClub,
        String entrenador,
        @NotNull @Valid List<CrearJugadorEnEquipoDTO> jugadores) {}
