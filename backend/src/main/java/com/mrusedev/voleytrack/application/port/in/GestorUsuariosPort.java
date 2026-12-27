package com.mrusedev.voleytrack.application.port.in;

import com.mrusedev.voleytrack.application.dto.in.*;
import com.mrusedev.voleytrack.application.dto.out.*;

public interface GestorUsuariosPort {
  SesionIniciadaDTO iniciarSesion(IniciarSesionDTO user);

  void cambiarContraseña(Long usuarioId,CambiarContraseñaDTO user);

  PlanilleroCreadoDTO crearPlanillero(PlanilleroDTO user);

  void cerrarSesion(Long usuarioId);
}
