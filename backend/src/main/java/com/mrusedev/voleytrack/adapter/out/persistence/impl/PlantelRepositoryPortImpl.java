package com.mrusedev.voleytrack.adapter.out.persistence.impl;

import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * La tabla {@code plantel} tiene clave compuesta (equipo_id, jugador_id) y sin id propio, así que
 * el adapter trabaja con SQL directo en vez de mapear una entidad.
 */
@Repository
public class PlantelRepositoryPortImpl implements PlantelRepositoryPort {

  private final JdbcTemplate jdbc;

  public PlantelRepositoryPortImpl(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void asignar(UUID equipoId, UUID jugadorId) {
    int reactivadas =
        jdbc.update(
            "UPDATE plantel SET activo = true, fecha_asignacion = now()"
                + " WHERE equipo_id = ? AND jugador_id = ? AND activo = false",
            equipoId,
            jugadorId);
    if (reactivadas > 0) {
      return;
    }
    jdbc.update(
        "INSERT INTO plantel (equipo_id, jugador_id)"
            + " SELECT ?, ? WHERE NOT EXISTS ("
            + "   SELECT 1 FROM plantel WHERE equipo_id = ? AND jugador_id = ? AND activo = true)",
        equipoId,
        jugadorId,
        equipoId,
        jugadorId);
  }

  @Override
  public void desasignar(UUID equipoId, UUID jugadorId) {
    jdbc.update(
        "UPDATE plantel SET activo = false WHERE equipo_id = ? AND jugador_id = ? AND activo = true",
        equipoId,
        jugadorId);
  }
}
