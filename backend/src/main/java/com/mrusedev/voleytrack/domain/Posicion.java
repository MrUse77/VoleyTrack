package com.mrusedev.voleytrack.domain;

public enum Posicion {
    ARMADOR,
    PUNTA_RECEPTOR,
    OPUESTO,
    CENTRAL,
    LIBERO;

    /** Interpreta el texto que llega de afuera. El mensaje de error vive acá, no en el adapter. */
    public static Posicion desde(String valor) {
        if (valor == null || valor.isBlank()) {
            throw new IllegalArgumentException("La posición del jugador es obligatoria");
        }
        try {
            return valueOf(valor);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Posición inválida: " + valor);
        }
    }
}
