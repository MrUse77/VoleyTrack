package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.AsignarJugadorDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.CrearJugadorEnEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarEquipoDTO;
import com.mrusedev.voleytrack.application.dto.in.EditarMiembroDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoActivoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.MiembroPlantelDTO;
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
    List<CrearJugadorEnEquipoDTO> pedidos =
        pedido.jugadores() == null ? List.of() : pedido.jugadores();
    List<Jugador> jugadores = new ArrayList<>();
    List<Posicion> posiciones = new ArrayList<>();
    for (CrearJugadorEnEquipoDTO pedidoJugador : pedidos) {
      Jugador jugador = jugadorDe(pedidoJugador);
      Posicion posicion = Posicion.desde(pedidoJugador.posicion());
      if (equipo.agregarJugador(jugador, pedidoJugador.dorsal(), posicion)
          == ResultadoAsignacion.DORSAL_DUPLICADO) {
        throw new ReglaDeNegocioException(
            "El dorsal " + pedidoJugador.dorsal() + " está repetido en el plantel del equipo");
      }
      jugadores.add(jugador);
      posiciones.add(posicion);
    }

    Equipo guardado = equipoRepo.guardar(equipo);
    for (int i = 0; i < jugadores.size(); i++) {
      Jugador jugador = jugadores.get(i);
      jugadorRepo.guardar(jugador);
      plantelRepo.asignar(
          guardado.getId(), jugador.getId(), pedidos.get(i).dorsal(), posiciones.get(i));
    }
    return aDTO(guardado);
  }



  @Override
  public EquipoDTO obtenerEquipo(UUID id) {
    return aDTO(
        equipoRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + id)));
  }

  @Override
  public List<EquipoDTO> obtenerEquipos() {
    List<Equipo> equipos = equipoRepo.buscarTodos();
    List<EquipoDTO> resultado = new ArrayList<>();
    for (Equipo equipo : equipos) {
      resultado.add(aDTO(equipo));
    }
    return resultado;
  }

  @Override
  public List<EquipoActivoDTO> obtenerEquiposActivos() {
    List<Equipo> equipos = equipoRepo.buscarTodos();
    List<EquipoActivoDTO> resultado = new ArrayList<>();
    for (Equipo equipo : equipos) {
      if (equipo.isActivo()) {
        resultado.add(aDTOActivo(equipo));
      }
    }
    return resultado;
  }

  @Override
  @Transactional
  public EquipoDTO actualizarEquipo(UUID id, EditarEquipoDTO pedido) {
    Equipo equipo =
        equipoRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + id));
    String nombreAnterior = equipo.getNombreClub();
    equipo.actualizarDatos(pedido.nombreClub(), pedido.entrenador());
    if (!nombreAnterior.equals(equipo.getNombreClub())
        && equipoRepo.existePorNombreClub(equipo.getNombreClub())) {
      throw new ReglaDeNegocioException("Ya existe un equipo con ese nombre");
    }
    equipoRepo.guardar(equipo);
    return aDTO(equipo);
  }
    @Override
    @Transactional
    public void darDeBajaEquipo(UUID id) {
      Equipo equipo  =
        equipoRepo
            .buscarPorId(id)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + id));
      equipo.desactivar();
      equipoRepo.guardar(equipo);

    }

    @Override
    @Transactional
    public MiembroPlantelDTO asignarJugador(UUID equipoId, AsignarJugadorDTO pedido) {
      Equipo equipo  =
        equipoRepo
            .buscarPorId(equipoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));
      if(!equipo.isActivo()){
        throw new ReglaDeNegocioException("El equipo está inactivo");
      }
      Jugador jugador = jugadorRepo.buscarPorId(pedido.jugadorId()).orElseThrow(()->new RecursoNoEncontradoException("Jugador no encontrado: "+pedido.jugadorId()));
      if(!jugador.isActivo()){
        throw new ReglaDeNegocioException("El jugador está inactivo");
      }
      Posicion pos= Posicion.desde(pedido.posicion());
      ResultadoAsignacion res = equipo.agregarJugador(jugador, pedido.dorsal(), pos);
      if(res==ResultadoAsignacion.DORSAL_DUPLICADO){
        throw new ReglaDeNegocioException("El dorsal "+pedido.dorsal()+" está repetido en el plantel del equipo");
      }else if(res == ResultadoAsignacion.YA_EN_EL_PLANTEL){
        throw new ReglaDeNegocioException("El jugador ya pertenece al equipo");
      }
      plantelRepo.asignar(equipoId, pedido.jugadorId(), pedido.dorsal(), pos);

      return aMiembroDTO(jugador, pedido.posicion(), pedido.dorsal());

    }
  @Override
  @Transactional
  public void desasignarJugador(UUID equipoId, UUID jugadorId){
      Equipo equipo  =
        equipoRepo
            .buscarPorId(equipoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));
      if(!equipo.isActivo()){
        throw new ReglaDeNegocioException("El equipo está inactivo");
      }
      Jugador jugador = jugadorRepo.buscarPorId(jugadorId).orElseThrow(()->new RecursoNoEncontradoException("Jugador no encontrado: "+jugadorId));
        if (!jugador.isActivo()) {
            throw new ReglaDeNegocioException("El jugador está inactivo");
        }
    if(!equipo.removerJugador(jugador)){
      throw new RecursoNoEncontradoException("El jugador no pertenece al equipo: " + jugadorId);
    }
    plantelRepo.desasignar(equipoId, jugadorId);
  }

  @Override
  @Transactional
  public MiembroPlantelDTO actualizarMiembro(UUID equipoId, UUID jugadorId, EditarMiembroDTO pedido){
      Equipo equipo  =
        equipoRepo
            .buscarPorId(equipoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));
      if(!equipo.isActivo()){
        throw new ReglaDeNegocioException("El equipo está inactivo");
      }
      Jugador jugador = jugadorRepo.buscarPorId(jugadorId).orElseThrow(()->new RecursoNoEncontradoException("Jugador no encontrado: "+jugadorId));
        if (!jugador.isActivo()) {
            throw new ReglaDeNegocioException("El jugador está inactivo");
        }
    Posicion posicion = Posicion.desde(pedido.posicion());
    int dorsal = pedido.dorsal();

    ResultadoAsignacion resultado;
    try {
      resultado = equipo.actualizarMiembro(jugador, dorsal, posicion);
    } catch (IllegalStateException e) {
      throw new RecursoNoEncontradoException(e.getMessage());
    }

    if (resultado == ResultadoAsignacion.DORSAL_DUPLICADO) {
      throw new ReglaDeNegocioException(
        "El dorsal " + dorsal + " está repetido en el plantel del equipo");
    }

    plantelRepo.actualizarMiembro(equipoId, jugadorId, dorsal, posicion);
    return aMiembroDTO(jugador, pedido.posicion(), pedido.dorsal());
  }

  private static Jugador jugadorDe(CrearJugadorEnEquipoDTO pedido) {
    return new Jugador(
        UUID.randomUUID(),
        pedido.nombre(),
        pedido.apellido(),
        pedido.fechaNacimiento());
  }

  private static EquipoActivoDTO aDTOActivo(Equipo equipo) {
    return new EquipoActivoDTO(equipo.getId(), equipo.getNombreClub(), equipo.getEntrenador());
  }

  private static MiembroPlantelDTO aMiembroDTO( Jugador jugador, String posicion, int dorsal) {
    return new MiembroPlantelDTO(jugador.getId(), jugador.getNombre(), jugador.getApellido(), jugador.getFechaNacimiento().toString(),posicion, dorsal, jugador.isActivo());
  }

  private static EquipoDTO aDTO(Equipo equipo) {
    return new EquipoDTO(equipo.getId(), equipo.getNombreClub(), equipo.getEntrenador(), equipo.isActivo());
  }


}
