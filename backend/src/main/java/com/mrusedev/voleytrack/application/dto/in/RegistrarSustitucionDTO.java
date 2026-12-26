package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record RegistrarSustitucionDTO(
    @NotNull(message = "El equipo es obligatorio") UUID equipoId,
    @NotNull(message = "El jugador que sale es obligatorio") UUID jugadorSaleId,
    @NotNull(message = "El jugador que entra es obligatorio") UUID jugadorEntraId) {}
