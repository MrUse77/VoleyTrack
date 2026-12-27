package com.mrusedev.voleytrack.application.dto.out;

import java.util.UUID;

/** Jugador visto desde un equipo: incluye el dorsal que lleva en ese equipo. */
public record MiembroPlantelDTO(
        UUID id,
        String nombre,
        String apellido,
        String fechaNacimiento,
        String posicion,
        int dorsal,
        boolean activo
) {}
