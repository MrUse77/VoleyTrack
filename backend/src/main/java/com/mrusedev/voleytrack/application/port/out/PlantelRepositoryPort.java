package com.mrusedev.voleytrack.application.port.out;

import java.util.UUID;

/**
 * Membresía jugador↔equipo (tabla {@code plantel}). El par (equipo, jugador) es la clave: un
 * jugador puede estar activo en más de un equipo.
 */
public interface PlantelRepositoryPort {

  /** Idempotente: si la membresía existía desasignada, la reactiva. */
  void asignar(UUID equipoId, UUID jugadorId);

  void desasignar(UUID equipoId, UUID jugadorId);
}
