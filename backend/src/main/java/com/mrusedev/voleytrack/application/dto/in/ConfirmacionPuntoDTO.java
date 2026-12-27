package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record ConfirmacionPuntoDTO(
        @NotNull UUID equipoId,
        @NotNull UUID jugadorId,
        @NotBlank String fundamento) {}
