package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record JugadorEnPosicion(
        @NotNull UUID jugadorId,
        int posicionEnCancha) {}
