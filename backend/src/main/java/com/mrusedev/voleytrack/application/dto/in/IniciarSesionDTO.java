package com.mrusedev.voleytrack.application.dto.in;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record IniciarSesionDTO(
    @NotBlank @Email String email,
    @NotBlank String password) {}
