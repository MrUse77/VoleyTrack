package com.mrusedev.voleytrack.application.dto.in;

import java.time.LocalDate;

public record EditarJugadorDTO(String nombre, String apellido, LocalDate fechaNacimiento) {}
