package com.mrusedev.voleytrack.application.port.in;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import java.util.List;
import java.util.UUID;

public interface GestorJugadorPort {

  JugadorDTO crear(CrearJugadorDTO pedido);

  JugadorDTO obtenerJugador(UUID id);
  List<JugadorDTO> obtenerJugadores();

  JugadorDTO actualizarJugador(UUID id, EditarJugadorDTO pedido);
  void darDeBajaJugador(UUID id);
}
