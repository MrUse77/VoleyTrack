package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotBlank;

public record EditarEquipoDTO(@NotBlank String nombreClub, String entrenador) {}
