package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;

/** Jugador nuevo que se crea ya vinculado a un equipo, con su dorsal en ese equipo. */
public record CrearJugadorEnEquipoDTO(
        @NotBlank String nombre,
        @NotBlank String apellido,
        @NotNull LocalDate fechaNacimiento,
        @NotBlank String posicion,
        @Positive int dorsal) {}
