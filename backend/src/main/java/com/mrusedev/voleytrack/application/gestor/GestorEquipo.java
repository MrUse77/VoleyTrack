package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoActivoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorEquipoPort;
import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.PlantelRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Posicion;
import com.mrusedev.voleytrack.domain.ResultadoAsignacion;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GestorEquipo implements GestorEquipoPort {

  private final EquipoRepositoryPort equipoRepo;
  private final JugadorRepositoryPort jugadorRepo;
  private final PlantelRepositoryPort plantelRepo;

  public GestorEquipo(
      EquipoRepositoryPort equipoRepo,
      JugadorRepositoryPort jugadorRepo,
      PlantelRepositoryPort plantelRepo) {
    this.equipoRepo = equipoRepo;
    this.jugadorRepo = jugadorRepo;
    this.plantelRepo = plantelRepo;
  }

  /**
   * CU-08: valida todo en memoria antes de tocar la base, y persiste dentro de una transacción. Si
   * un jugador repite dorsal dentro del plantel, no se guarda nada.
   */
  @Override
  @Transactional
  public EquipoDTO crear(CrearEquipoDTO pedido) {
    if (equipoRepo.existePorNombreClub(pedido.nombreClub())) {
      throw new ReglaDeNegocioException("Ya existe un equipo con ese nombre");
    }

    Equipo equipo = new Equipo(UUID.randomUUID(), pedido.nombreClub(), pedido.entrenador());
    List<Jugador> jugadores = jugadoresDe(pedido.jugadores());
    for (Jugador jugador : jugadores) {
      if (equipo.agregarJugador(jugador) == ResultadoAsignacion.DORSAL_DUPLICADO) {
        throw new ReglaDeNegocioException(
            "El dorsal " + jugador.getDorsal() + " está repetido en el plantel del equipo");
      }
    }

    Equipo guardado = equipoRepo.guardar(equipo);
    for (Jugador jugador : jugadores) {
      jugadorRepo.guardar(jugador);
      plantelRepo.asignar(guardado.getId(), jugador.getId());
    }
    return aDTO(guardado);
  }

  @Override
  public EquipoDTO obtenerEquipo(UUID id) {
    Optional<Equipo> e = equipoRepo.buscarPorId(id);
    if(e.isEmpty()){
      throw new RecursoNoEncontradoException("Equipo no encontrado: "+id);
    }

    return  aDTO(e.get());
  }

  @Override
  public List<EquipoDTO> obtenerEquipos() {
    List<Equipo> e = equipoRepo.buscarTodos();
    if(e.isEmpty()){
      return new ArrayList<EquipoDTO>();
    }
    List<EquipoDTO> esDto = new ArrayList<EquipoDTO>();
    e.forEach((Equipo t) -> {
      EquipoDTO eDto = aDTO(t);
      esDto.add(eDto);
    });

    return esDto;
  }

  @Override
  public List<EquipoActivoDTO> obtenerEquiposActivos() {
    List<Equipo> e = equipoRepo.buscarTodos();
    if(e.isEmpty()){
      return new ArrayList<EquipoActivoDTO>();
    }
    List<EquipoActivoDTO> esDto = new ArrayList<EquipoActivoDTO>();
    e.forEach((Equipo t) -> {
      if(t.isActivo()){
      EquipoActivoDTO eDto = aDTOActivo(t);
      esDto.add(eDto);
      }
    });

    return esDto;
  }

  private static List<Jugador> jugadoresDe(List<CrearJugadorDTO> pedidos) {
    if (pedidos == null) {
      return List.of();
    }
    return pedidos.stream()
        .map(
            pedido ->
                new Jugador(
                    UUID.randomUUID(),
                    pedido.nombre(),
                    pedido.apellido(),
                    pedido.fechaNacimiento(),
                    pedido.dorsal(),
                    Posicion.desde(pedido.posicion())))
        .toList();
  }

  private static EquipoActivoDTO aDTOActivo(Equipo equipo) {
    return new EquipoActivoDTO(equipo.getId(), equipo.getNombreClub(), equipo.getEntrenador());
  }

  private static EquipoDTO aDTO(Equipo equipo) {
    return new EquipoDTO(equipo.getId(), equipo.getNombreClub(), equipo.getEntrenador(), equipo.isActivo());
  }
}
