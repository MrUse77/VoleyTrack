package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.util.UUID;

public record AsignarJugadorDTO(
        @NotNull UUID jugadorId,
        @Positive int dorsal,
        @NotBlank String posicion) {}
