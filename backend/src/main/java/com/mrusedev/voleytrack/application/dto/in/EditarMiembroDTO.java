package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public record EditarMiembroDTO(
        @Positive int dorsal,
        @NotBlank String posicion) {}
