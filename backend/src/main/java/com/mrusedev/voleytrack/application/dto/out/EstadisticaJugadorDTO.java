package com.mrusedev.voleytrack.application.dto.out;

import java.util.UUID;

public record EstadisticaJugadorDTO(UUID jugadorId, String nombre, String apellido,EstadisticaValoresDTO valores) {
}
