package com.mrusedev.voleytrack.application.dto.out;

import java.util.UUID;

public record SustitucionRegistradaDTO(UUID id, UUID equipoId, UUID jugadorSaleId, UUID jugadorEntraId, String tipo, int cambiosRestantes) {
}
