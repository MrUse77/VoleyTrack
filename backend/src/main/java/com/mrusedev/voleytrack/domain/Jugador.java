package com.mrusedev.voleytrack.domain;

import java.time.LocalDate;
import java.util.UUID;

public class Jugador {
    private final UUID id;
    private String nombre;
    private String apellido;
    private LocalDate fechaNacimiento;
    private boolean activo;

    public Jugador(UUID id, String nombre, String apellido, LocalDate fechaNacimiento) {
        validarDatos(nombre, apellido, fechaNacimiento);
        this.id = id;
        this.nombre = nombre;
        this.apellido = apellido;
        this.fechaNacimiento = fechaNacimiento;
        this.activo = true;
    }

    public UUID getId() { return id; }

    public String getNombre() { return nombre; }

    public String getApellido() { return apellido; }

    public LocalDate getFechaNacimiento() { return fechaNacimiento; }

    public boolean isActivo() { return activo; }

    public void actualizarDatos(String nombre, String apellido, LocalDate fechaNacimiento) {
        validarDatos(nombre, apellido, fechaNacimiento);
        this.nombre = nombre;
        this.apellido = apellido;
        this.fechaNacimiento = fechaNacimiento;
    }

    private static void validarDatos(String nombre, String apellido, LocalDate fechaNacimiento) {
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("El nombre del jugador es obligatorio");
        }
        if (apellido == null || apellido.isBlank()) {
            throw new IllegalArgumentException("El apellido del jugador es obligatorio");
        }
        if (fechaNacimiento == null) {
            throw new IllegalArgumentException("La fecha de nacimiento es obligatoria");
        }
    }

    public void desactivar() {
        this.activo = false;
    }

    public void activar() {
        this.activo = true;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Jugador otro)) return false;
        return id != null && id.equals(otro.id);
    }

    @Override
    public int hashCode() {
        return id != null ? id.hashCode() : 0;
    }
}
