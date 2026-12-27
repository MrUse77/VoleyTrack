package com.mrusedev.voleytrack.domain;

/** Resultado de intentar sumar un jugador al plantel. El dominio informa; la aplicación decide. */
public enum ResultadoAsignacion {
    OK,
    DORSAL_DUPLICADO,
    YA_EN_EL_PLANTEL
}
