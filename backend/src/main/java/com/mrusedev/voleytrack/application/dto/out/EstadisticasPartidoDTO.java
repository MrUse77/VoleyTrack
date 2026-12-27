package com.mrusedev.voleytrack.application.dto.out;

import java.util.List;
import java.util.UUID;

public record EstadisticasPartidoDTO(UUID partidoId, EstadisticaEquipoDTO equipoLocal, EstadisticaEquipoDTO equipoVisitante, List<EstadisticaSetDTO> sets) {
}
