package com.mrusedev.voleytrack.application.dto.out;

public record EstadisticaValoresDTO(
        int ataques,
        int bloqueos,
        int saques,
        int errores,
        int puntosJugados,
        int recepciones,
        int erroresNoForzados,
        int erroresSaque,
        int puntos,
        int ataquePorcentaje) {}
