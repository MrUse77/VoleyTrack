package com.mrusedev.voleytrack.adapter.in.web;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.port.in.GestorJugadorPort;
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
@RequestMapping("/api/jugadores")
public class JugadorController {

  private final GestorJugadorPort gestorJugadorPort;

  public JugadorController(GestorJugadorPort gestorJugadorPort) {
    this.gestorJugadorPort = gestorJugadorPort;
  }

  @GetMapping("/{jugadorId}")
  public JugadorDTO obtenerJugador(@PathVariable UUID jugadorId) {
    return gestorJugadorPort.obtenerJugador(jugadorId);
  }
  @GetMapping
  public List<JugadorDTO> obtenerJugadores() {
    return gestorJugadorPort.obtenerJugadores();
  }

  @PostMapping
  public ResponseEntity<JugadorDTO> crear(@Valid @RequestBody CrearJugadorDTO pedido) {
    JugadorDTO creado = gestorJugadorPort.crear(pedido);
    return ResponseEntity.created(URI.create("/api/jugadores/" + creado.id())).body(creado);
  }

  @PutMapping("/{jugadorId}")
  public JugadorDTO actualizarJugador(
      @PathVariable UUID jugadorId, @Valid @RequestBody EditarJugadorDTO pedido) {
    return gestorJugadorPort.actualizarJugador(jugadorId, pedido);
  }
  @DeleteMapping("/{jugadorId}")
  public ResponseEntity<Void> darDeBajaJugador(@PathVariable UUID jugadorId) {
    gestorJugadorPort.darDeBajaJugador(jugadorId);
    return ResponseEntity.noContent().build();
  }
}
