package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.in.GestorJugadorPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.domain.Jugador;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** CU-05: crear jugador. El alta nace sin equipo; la pertenencia se asigna en CU-11. */
@Service
public class GestorJugador implements GestorJugadorPort {

  private final JugadorRepositoryPort jugadorRepo;

  public GestorJugador(JugadorRepositoryPort jugadorRepo) {
    this.jugadorRepo = jugadorRepo;
  }

  @Override
  public JugadorDTO crear(CrearJugadorDTO pedido) {
    Jugador jugador =
        new Jugador(
            UUID.randomUUID(),
            pedido.nombre(),
            pedido.apellido(),
            pedido.fechaNacimiento());
    return aDTO(jugadorRepo.guardar(jugador));
  }

  @Override
  public JugadorDTO obtenerJugador(UUID id) {
    return aDTO(
        jugadorRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Jugador no encontrado: " + id)));
  }

  @Override
  public List<JugadorDTO> obtenerJugadores() {
    List<Jugador> jugadores = jugadorRepo.buscarTodos();
    List<JugadorDTO> resultado = new ArrayList<>();
    for (Jugador jugador : jugadores) {
      resultado.add(aDTO(jugador));
    }
    return resultado;
  }

  @Override
  @Transactional
  public JugadorDTO actualizarJugador(UUID id, EditarJugadorDTO pedido) {
    Jugador jugador =
        jugadorRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Jugador no encontrado: " + id));
    jugador.actualizarDatos(pedido.nombre(), pedido.apellido(), pedido.fechaNacimiento());
    return aDTO(jugadorRepo.guardar(jugador));
  }
  
    @Override
    @Transactional
    public void darDeBajaJugador(UUID id) {
    Jugador jugador =
        jugadorRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Jugador no encontrado: " + id));
      jugador.desactivar();
      jugadorRepo.guardar(jugador);
    }

  private static JugadorDTO aDTO(Jugador jugador) {
    return new JugadorDTO(
        jugador.getId(),
        jugador.getNombre(),
        jugador.getApellido(),
        jugador.getFechaNacimiento().toString(),
        jugador.isActivo());
  }

}
