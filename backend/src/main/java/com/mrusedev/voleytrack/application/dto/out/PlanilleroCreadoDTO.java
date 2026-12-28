package com.mrusedev.voleytrack.application.dto.out;

public record PlanilleroCreadoDTO(
    Long id,
    String nombre,
    String apellido,
    String dni,
    String telefono,
    String email,
    String passwordTemporal) {}
