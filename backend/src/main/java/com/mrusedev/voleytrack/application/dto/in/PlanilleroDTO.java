package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record PlanilleroDTO(
    @NotBlank String nombre,
    @NotBlank String apellido,
    @NotBlank String dni,
    @NotBlank String telefono,
    @NotBlank @Email String email) {}
