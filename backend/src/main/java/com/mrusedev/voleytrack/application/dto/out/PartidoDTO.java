package com.mrusedev.voleytrack.application.dto.out;

import java.time.LocalDateTime;
import java.util.UUID;

public record PartidoDTO(UUID id,UUID equipoLocalId,String equipoLocalNombre, UUID equipoVisitanteId, String equipoVisitanteNombre, LocalDateTime fechaHora, String estado) {}

