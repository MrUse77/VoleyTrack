package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.JugadorDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.in.GestorJugadorPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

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
            pedido.fechaNacimiento(),
            pedido.dorsal(),
            Posicion.desde(pedido.posicion()));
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
    List<Jugador> j = jugadorRepo.buscarTodos();
    if(j.isEmpty()){
      return new ArrayList<JugadorDTO>();
    }
    List<JugadorDTO> esDto = new ArrayList<JugadorDTO>();
    j.forEach((Jugador p) -> {
      JugadorDTO pDto = aDTO(p);
      esDto.add(pDto);
    });

    return esDto;
    }

  private static JugadorDTO aDTO(Jugador jugador) {
    return new JugadorDTO(
        jugador.getId(),
        jugador.getNombre(),
        jugador.getApellido(),
        jugador.getFechaNacimiento().toString(),
        jugador.getDorsal(),
        jugador.getPosicion().name(),
        jugador.isActivo());
  }

}
