package com.mrusedev.voleytrack.adapter.out.persistence.impl;

import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.MiembroPlantel;
import com.mrusedev.voleytrack.domain.Posicion;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * La tabla {@code miembro_plantel} tiene clave compuesta (equipo_id, jugador_id) y sin id
 * propio, así que el adapter trabaja con SQL directo en vez de mapear una entidad.
 */
@Repository
public class PlantelRepositoryPortImpl implements PlantelRepositoryPort {

  private final JdbcTemplate jdbc;

  public PlantelRepositoryPortImpl(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void asignar(UUID equipoId, UUID jugadorId, int dorsal, Posicion posicion) {
    int reactivadas =
        jdbc.update(
            "UPDATE miembro_plantel SET activo = true, dorsal = ?, posicion = ?,"
                + " fecha_asignacion = now()"
                + " WHERE equipo_id = ? AND jugador_id = ? AND activo = false",
            dorsal,
            posicion.name(),
            equipoId,
            jugadorId);
    if (reactivadas > 0) {
      return;
    }
    jdbc.update(
        "INSERT INTO miembro_plantel (equipo_id, jugador_id, dorsal, posicion)"
            + " SELECT ?, ?, ?, ? WHERE NOT EXISTS ("
            + "   SELECT 1 FROM miembro_plantel"
            + "   WHERE equipo_id = ? AND jugador_id = ? AND activo = true)",
        equipoId,
        jugadorId,
        dorsal,
        posicion.name(),
        equipoId,
        jugadorId);
  }

  @Override
  public void desasignar(UUID equipoId, UUID jugadorId) {
    jdbc.update(
        "UPDATE miembro_plantel SET activo = false"
            + " WHERE equipo_id = ? AND jugador_id = ? AND activo = true",
        equipoId,
        jugadorId);
  }

  @Override
  public void actualizarMiembro(UUID equipoId, UUID jugadorId, int dorsal, Posicion posicion) {
    int actualizadas =
        jdbc.update(
            "UPDATE miembro_plantel SET dorsal = ?, posicion = ?"
                + " WHERE equipo_id = ? AND jugador_id = ? AND activo = true",
            dorsal,
            posicion.name(),
            equipoId,
            jugadorId);
    if (actualizadas == 0) {
      throw new IllegalStateException("El jugador no pertenece al equipo: " + jugadorId);
    }
  }

  @Override
  public List<MiembroPlantel> listarActivosPorEquipo(UUID equipoId) {
    return jdbc.query(
        "SELECT j.id, j.nombre, j.apellido, j.fecha_nacimiento, j.activo,"
            + " m.dorsal, m.posicion"
            + " FROM miembro_plantel m JOIN jugadores j ON j.id = m.jugador_id"
            + " WHERE m.equipo_id = ? AND m.activo = true",
        (rs, rowNum) -> {
          Jugador jugador =
              new Jugador(
                  rs.getObject("id", UUID.class),
                  rs.getString("nombre"),
                  rs.getString("apellido"),
                  rs.getObject("fecha_nacimiento", LocalDate.class));
          if (!rs.getBoolean("activo")) {
            jugador.desactivar();
          }
          return new MiembroPlantel(
              jugador,
              rs.getInt("dorsal"),
              Posicion.valueOf(rs.getString("posicion")));
        },
        equipoId);
  }
}
