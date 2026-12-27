package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.UUID;

public record CrearPartidoDTO(
    @NotNull UUID equipoLocalId,
    @NotNull UUID equipoVisitanteId,
    @NotNull LocalDateTime fechaHora,
    Integer cantSets) {}
