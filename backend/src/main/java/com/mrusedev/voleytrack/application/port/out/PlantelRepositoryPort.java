package com.mrusedev.voleytrack.application.port.out;

import com.mrusedev.voleytrack.domain.MiembroPlantel;
import com.mrusedev.voleytrack.domain.Posicion;
import java.util.List;
import java.util.UUID;

/**
 * Membresía jugador↔equipo (tabla {@code miembro_plantel}). El par (equipo, jugador) es la
 * clave: un jugador puede estar activo en más de un equipo, con dorsal y posición distintos en
 * cada uno.
 */
public interface PlantelRepositoryPort {

  /** Idempotente: si la membresía existía desasignada, la reactiva y actualiza dorsal y posición. */
  void asignar(UUID equipoId, UUID jugadorId, int dorsal, Posicion posicion);

  void desasignar(UUID equipoId, UUID jugadorId);

  /** Actualiza dorsal y posición de una membresía activa. */
  void actualizarMiembro(UUID equipoId, UUID jugadorId, int dorsal, Posicion posicion);

  /** Miembros activos del equipo, con su dorsal y posición. */
  List<MiembroPlantel> listarActivosPorEquipo(UUID equipoId);
}
