package com.mrusedev.voleytrack.application.dto.out;

public record EstadisticaSetDTO(
        int numeroSet,
        boolean esTieBreak,
        String estado,
        EstadisticaEquipoDTO equipoLocal,
        EstadisticaEquipoDTO equipoVisitante) {}
