package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.in.AsignarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarMiembroDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.MiembroPlantelDTO;
import com.mrusedev.voleytrack.application.port.in.GestorEquipoPort;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/equipos")
public class EquipoController {

  private final GestorPartidoPort gestorPartidoPort;
  private final GestorEquipoPort gestorEquipoPort;

  public EquipoController(
      GestorPartidoPort gestorPartidoPort, GestorEquipoPort gestorEquipoPort) {
    this.gestorPartidoPort = gestorPartidoPort;
    this.gestorEquipoPort = gestorEquipoPort;
  }

  /** CU-08: alta del equipo con su plantel inicial en una sola request. */
  @PostMapping
  public ResponseEntity<EquipoDTO> crear(@Valid @RequestBody CrearEquipoDTO pedido) {
    EquipoDTO creado = gestorEquipoPort.crear(pedido);
    return ResponseEntity.created(URI.create("/api/equipos/" + creado.id())).body(creado);
  }

  @GetMapping("/{equipoId}/jugadores")
  public List<MiembroPlantelDTO> cargarJugadoresDisponibles(@PathVariable UUID equipoId) {
    return gestorPartidoPort.cargarJugadoresDisponibles(equipoId);
  }
  @GetMapping("/{equipoId}")
  public EquipoDTO obtenerEquipo(@PathVariable UUID equipoId) {
    return gestorEquipoPort.obtenerEquipo(equipoId);
  }
  @GetMapping
  public List<EquipoDTO> obtenerEquipos() {
    return gestorEquipoPort.obtenerEquipos();
  }

  @PutMapping("/{equipoId}")
  public EquipoDTO actualizarEquipo(@PathVariable UUID equipoId, @Valid @RequestBody EditarEquipoDTO equipoActualizado) {
    return gestorEquipoPort.actualizarEquipo(equipoId, equipoActualizado);
  }


  @DeleteMapping("/{equipoId}")
  public ResponseEntity<Void> darDeBajaEquipo(@PathVariable UUID equipoId) {
    gestorEquipoPort.darDeBajaEquipo(equipoId);
    return ResponseEntity.noContent().build();
  }
  @PostMapping("/{equipoId}/jugadores")
  public ResponseEntity<MiembroPlantelDTO> asignarJugador(
      @PathVariable UUID equipoId, @Valid @RequestBody AsignarJugadorDTO pedido) {
    MiembroPlantelDTO creado = gestorEquipoPort.asignarJugador(equipoId, pedido);
    return ResponseEntity.created(
            URI.create("/api/equipos/" + equipoId + "/jugadores/" + creado.id()))
        .body(creado);
  }

  @PutMapping("/{equipoId}/jugadores/{jugadorId}")
  public MiembroPlantelDTO actualizarMiembro(
      @PathVariable UUID equipoId,
      @PathVariable UUID jugadorId,
      @Valid @RequestBody EditarMiembroDTO pedido) {
    return gestorEquipoPort.actualizarMiembro(equipoId, jugadorId, pedido);
  }
  @DeleteMapping("/{equipoId}/jugadores/{jugadorId}")
  public ResponseEntity<Void> desasignarJugador(@PathVariable UUID equipoId,@PathVariable UUID jugadorId) {
     gestorEquipoPort.desasignarJugador(equipoId, jugadorId);
    return ResponseEntity.noContent().build();
  }
}
