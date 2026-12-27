package com.mrusedev.voleytrack.application.dto.out;

import java.util.UUID;

public record EquipoDTO(UUID id, String nombreClub, String entrenador,boolean activo) {}
