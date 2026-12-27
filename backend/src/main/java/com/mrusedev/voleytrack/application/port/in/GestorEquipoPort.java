package com.mrusedev.voleytrack.application.port.in;

import com.mrusedev.voleytrack.application.dto.in.AsignarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarMiembroDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoActivoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.MiembroPlantelDTO;
import java.util.List;
import java.util.UUID;

public interface GestorEquipoPort {

  /** CU-08: alta atómica del equipo con su plantel inicial. */
  EquipoDTO crear(CrearEquipoDTO pedido);

  EquipoDTO obtenerEquipo(UUID id);

  List<EquipoDTO> obtenerEquipos();
  List<EquipoActivoDTO> obtenerEquiposActivos();

  EquipoDTO actualizarEquipo(UUID id, EditarEquipoDTO equipo);
  MiembroPlantelDTO asignarJugador(UUID equipoId, AsignarJugadorDTO pedido);
  void desasignarJugador(UUID equipoId, UUID jugadorId);
   MiembroPlantelDTO actualizarMiembro(UUID equipoId, UUID jugadorId, EditarMiembroDTO pedido);
  

  void darDeBajaEquipo(UUID id);

}
