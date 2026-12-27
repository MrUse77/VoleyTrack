package com.mrusedev.voleytrack.application.dto.out;

import java.util.List;
import java.util.UUID;

public record EstadisticaEquipoDTO(
        UUID equipoId,
        String nombre,
        EstadisticaValoresDTO totales,
        List<EstadisticaJugadorDTO> jugadores) {}
