package com.mrusedev.voleytrack.application.dto.in;

import java.time.LocalDate;

/** Jugador nuevo que se crea ya vinculado a un equipo, con su dorsal en ese equipo. */
public record CrearJugadorEnEquipoDTO(
        String nombre, String apellido, LocalDate fechaNacimiento, String posicion, int dorsal) {}
