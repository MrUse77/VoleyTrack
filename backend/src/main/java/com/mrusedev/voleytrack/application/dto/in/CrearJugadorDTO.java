package com.mrusedev.voleytrack.application.dto.in;

import java.time.LocalDate;

public record CrearJugadorDTO(
        String nombre, String apellido, LocalDate fechaNacimiento, int dorsal, String posicion) {}
