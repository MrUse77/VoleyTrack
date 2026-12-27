package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.in.CrearPartidoDTO;
import com.mrusedev.voleytrack.application.dto.in.JugadorEnPosicion;
import com.mrusedev.voleytrack.application.dto.in.RegistrarSustitucionDTO;
import com.mrusedev.voleytrack.application.dto.out.AlineacionPreviewDTO;
import com.mrusedev.voleytrack.application.dto.out.CambioPizarraDTO;
import com.mrusedev.voleytrack.application.dto.out.ConfirmacionDTO;
import com.mrusedev.voleytrack.application.dto.out.DatosInicioPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.EquiposDTO;
import com.mrusedev.voleytrack.application.dto.out.InicioSetDTO;
import com.mrusedev.voleytrack.application.dto.out.MiembroPlantelDTO;
import com.mrusedev.voleytrack.application.dto.out.OpcionesPuntoDTO;
import com.mrusedev.voleytrack.application.dto.out.PartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PizarraEnVivoDTO;
import com.mrusedev.voleytrack.application.dto.out.PuntoRegistradoDTO;
import com.mrusedev.voleytrack.application.dto.out.SustitucionRegistradaDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.exception.ReglaDeNegocioException;
import com.mrusedev.voleytrack.application.port.in.GestorPartidoPort;
import com.mrusedev.voleytrack.application.port.in.GestorPizarraPort;
import com.mrusedev.voleytrack.application.port.out.EquipoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.EventoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.JugadorRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.NotificadorPizarraPort;
import com.mrusedev.voleytrack.application.port.out.PartidoRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.SetRepositoryPort;
import com.mrusedev.voleytrack.application.port.out.SustitucionRepositoryPort;
import com.mrusedev.voleytrack.domain.Alineacion;
import com.mrusedev.voleytrack.domain.AlineacionJugador;
import com.mrusedev.voleytrack.domain.CantSets;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.EstadoPartido;
import com.mrusedev.voleytrack.domain.EstadoSet;
import com.mrusedev.voleytrack.domain.Evento;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Lado;
import com.mrusedev.voleytrack.domain.MiembroPlantel;
import com.mrusedev.voleytrack.domain.Partido;
import com.mrusedev.voleytrack.domain.Posicion;
import com.mrusedev.voleytrack.domain.SetPartido;
import com.mrusedev.voleytrack.domain.Sustitucion;
import com.mrusedev.voleytrack.domain.TipoFundamento;
import com.mrusedev.voleytrack.domain.TipoLado;
import com.mrusedev.voleytrack.domain.TipoSustitucion;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GestorPartido implements GestorPartidoPort {

    private final PartidoRepositoryPort partidoRepo;
    private final EquipoRepositoryPort equipoRepo;
    private final JugadorRepositoryPort jugadorRepo;
    private final SetRepositoryPort setRepo;
    private final EventoRepositoryPort eventoRepo;
    private final SustitucionRepositoryPort sustitucionRepo;
    private final NotificadorPizarraPort notificadorPizarra;
    private final GestorPizarraPort gestorPizarra;

    public GestorPartido(
        PartidoRepositoryPort partidoRepo,
        EquipoRepositoryPort equipoRepo,
        JugadorRepositoryPort jugadorRepo,
        SetRepositoryPort setRepo,
        EventoRepositoryPort eventoRepo,
        SustitucionRepositoryPort sustitucionRepo,
        NotificadorPizarraPort notificadorPizarra,
        GestorPizarraPort gestorPizarra) {
        this.partidoRepo = partidoRepo;
        this.equipoRepo = equipoRepo;
        this.jugadorRepo = jugadorRepo;
        this.setRepo = setRepo;
        this.eventoRepo = eventoRepo;
        this.sustitucionRepo = sustitucionRepo;
        this.notificadorPizarra = notificadorPizarra;
        this.gestorPizarra = gestorPizarra;
    }

    // ── RF-6/RF-7: Carga de datos de inicio ──

    @Override
    public DatosInicioPartidoDTO cargarDatosInicio(UUID partidoId) {
        Partido partido = buscarPartido(partidoId);

        Lado ladoLocal =
            partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.LOCAL)
                .findFirst()
                .orElseThrow();
        Lado ladoVisitante =
            partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.VISITANTE)
                .findFirst()
                .orElseThrow();

        return new DatosInicioPartidoDTO(
            partido.getId(),
            ladoLocal.getEquipo().getNombreClub(),
            ladoVisitante.getEquipo().getNombreClub(),
            partido.getCantSets().getCantidad(),
            partido.getCantSets().setsParaGanar(),
            partido.getEstado().name());
    }

    // ── RF-9: Crear set ──

    @Override
    @Transactional
    public InicioSetDTO crearSet(UUID partidoId) {
        Partido partido = buscarPartido(partidoId);
        SetPartido set;
        try {
            set = partido.iniciarSet();
        } catch (IllegalStateException e) {
            throw new ReglaDeNegocioException(e.getMessage());
        }
        setRepo.guardar(set, partidoId);
        return new InicioSetDTO(
            set.getId(), set.getNumeroSet(), set.isEsTieBreak(), set.getMarcador().getLimitePuntos());
    }

    // ── RF-8: Crear alineación ──

    @Override
    @Transactional
    public AlineacionPreviewDTO crearAlineacion(UUID setId, UUID equipoId) {
        SetPartido set = buscarSet(setId);

        Equipo equipo = buscarEquipoDelSet(set, equipoId);
        Alineacion alineacion = set.crearAlineacion(equipo);
        setRepo.guardar(set, buscarPartidoIdDeSet(setId));
        return toPreview(alineacion);
    }

    @Override
    public List<MiembroPlantelDTO> cargarJugadoresDisponibles(UUID equipoId) {
        Equipo equipo = buscarEquipo(equipoId);
        return equipo.getMiembrosActivos().stream()
            .map(this::toMiembroPlantelDTO)
            .toList();
    }

    @Override
    @Transactional
    public AlineacionPreviewDTO agregarJugadorAAlineacion(
        UUID setId, UUID equipoId, UUID jugadorId, int posicion) {
        SetPartido set = buscarSet(setId);
        Equipo equipo = buscarEquipoDelSet(set, equipoId);
        Alineacion alineacion = set.getAlineacion(equipo);
        if (alineacion == null) {
            throw new RecursoNoEncontradoException(
                "Alineación no encontrada para el equipo: " + equipoId);
        }

        Jugador jugador = buscarJugador(jugadorId);
        alineacion.agregarJugador(jugador, posicion, true);
        setRepo.guardar(set, buscarPartidoIdDeSet(setId));
        return toPreview(alineacion);
    }

    // ── RF-12: Asignar saque inicial ──

    @Override
    @Transactional
    public void seleccionarEquipoSaqueInicial(UUID partidoId, UUID setId, UUID equipoId) {
        SetPartido set = buscarSet(setId);
        if (!partidoId.equals(buscarPartidoIdDeSet(setId))) {
            throw new RecursoNoEncontradoException("Set no encontrado: " + setId);
        }
        Equipo equipo = buscarEquipoDelSet(set, equipoId);
        set.asignarSaqueInicial(equipo);
        setRepo.guardar(set, buscarPartidoIdDeSet(setId));
    }

    // ── RF-8: Guardar alineación completa ──

    @Override
    @Transactional
    public AlineacionPreviewDTO guardarAlineacion(
        UUID partidoId, UUID setId, UUID equipoId, List<JugadorEnPosicion> titulares) {
        buscarPartido(partidoId);
        SetPartido set = buscarSet(setId);

        // El set tiene que pertenecer al partido indicado; si no, se reporta como no encontrado
        // para no operar silenciosamente sobre un set de otro partido.
        UUID setPartidoId = buscarPartidoIdDeSet(setId);
        if (!setPartidoId.equals(partidoId)) {
            throw new RecursoNoEncontradoException("Set no encontrado: " + setId);
        }

        Equipo equipo = buscarEquipoDelSet(set, equipoId);
        Alineacion alineacion;
        try {
            alineacion = set.crearAlineacion(equipo);
            for (JugadorEnPosicion titular : titulares) {
                Jugador jugador = buscarJugador(titular.jugadorId());
                alineacion.agregarJugador(jugador, titular.posicionEnCancha(), true);
            }

        } catch (IllegalStateException e) {
            throw new ReglaDeNegocioException(e.getMessage());
        }

        setRepo.guardar(set, partidoId);
        return toPreview(alineacion);
    }

    // ── RF-9: Confirmar inicio de partido ──

    @Override
    @Transactional
    public ConfirmacionDTO confirmarInicioPartido(UUID partidoId, UUID setId) {
        Partido partido = buscarPartido(partidoId);
        SetPartido set = buscarSet(setId);

        // El set tiene que pertenecer al partido indicado; si no, se reporta como no encontrado
        // para no mover silenciosamente un set de otro partido.
        UUID setPartidoId = buscarPartidoIdDeSet(setId);
        if (!setPartidoId.equals(partidoId)) {
            throw new RecursoNoEncontradoException("Set no encontrado: " + setId);
        }

        try {
            if (partido.getEstado() == EstadoPartido.PROGRAMADO) {
                partido.iniciar();
            }
            set.iniciar();
        } catch (RuntimeException e) {
            throw new ReglaDeNegocioException(e.getMessage());
        }
        // Persistence outside try-catch: any failure here rolls back the transaction
        partidoRepo.guardar(partido);
        setRepo.guardar(set, partido.getId());
        return ConfirmacionDTO.ok("Partido iniciado correctamente");
    }

    // ── RF-10: Iniciar anotación ──

    @Override
    public EquiposDTO iniciarAnotacion(UUID partidoId) {
        Partido partido = buscarPartido(partidoId);
        SetPartido set = partido.getSetActual();
        Lado local =
            partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.LOCAL)
                .findFirst()
                .orElseThrow();
        Lado visitante =
            partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.VISITANTE)
                .findFirst()
                .orElseThrow();

        return new EquiposDTO(
            new EquiposDTO.EquipoDTO(local.getEquipo().getId(), local.getEquipo().getNombreClub()),
            new EquiposDTO.EquipoDTO(
                visitante.getEquipo().getId(), visitante.getEquipo().getNombreClub()),
            set != null ? set.getNumeroSet() : 1,
            set != null ? set.getMarcador().getPuntos(local) : 0,
            set != null ? set.getMarcador().getPuntos(visitante) : 0);
    }

    // ── RF-10: Cargar opciones de punto ──

    @Override
    public OpcionesPuntoDTO cargarOpcionesPunto(UUID setId, UUID equipoId) {
        SetPartido set = buscarSet(setId);
        Equipo equipo = buscarEquipoDelSet(set, equipoId);
        Alineacion alineacion = set.getAlineacion(equipo);
        List<OpcionesPuntoDTO.JugadorOpcionDTO> jugadores = List.of();

        if (alineacion != null) {
            jugadores =
                alineacion.getJugadoresEnCancha().stream()
                    .map(
                        aj ->
                            new OpcionesPuntoDTO.JugadorOpcionDTO(
                                aj.getJugador().getId(),
                                aj.getJugador().getNombre(),
                                aj.getJugador().getApellido(),
                                equipo.dorsalDe(aj.getJugador()),
                                true))
                    .toList();
        }

        List<String> fundamentos = TipoFundamento.getFundamentos();
        return new OpcionesPuntoDTO(equipo.getId(), equipo.getNombreClub(), jugadores, fundamentos);
    }

    // ── RF-10: Confirmar punto ──

    @Override
    @Transactional
    public ConfirmacionDTO confirmarPunto(
        UUID partidoId, UUID equipoId, UUID jugadorId, String tipoFundamento) {
        Partido partido = buscarPartido(partidoId);
        Equipo equipo = buscarEquipoDelPartido(partido, equipoId);
        Jugador jugador = buscarJugador(jugadorId);

        TipoFundamento fundamento;
        try {
            fundamento = TipoFundamento.valueOf(tipoFundamento);
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Fundamento inválido: " + tipoFundamento);
        }

        Evento evento;
        try {
            evento = partido.anotarPunto(equipo, jugador, fundamento);
        } catch (RuntimeException e) {
            throw new ReglaDeNegocioException(e.getMessage());
        }

        SetPartido set = partido.getSetActual();
        // Persistence outside try-catch: any failure here rolls back the transaction
        partidoRepo.guardar(partido);
        if (set != null) {
            setRepo.guardar(set, partido.getId());
            eventoRepo.guardar(evento, set.getId());
        }

        PizarraEnVivoDTO pizarraActualizada = gestorPizarra.obtenerPizarra(partidoId);
        PuntoRegistradoDTO punto =
            new PuntoRegistradoDTO(
                equipo.getId(),
                jugador.getId(),
                jugador.getNombre(),
                jugador.getApellido(),
                fundamento.name(),
                set != null ? set.getNumeroSet() : 0);
        notificadorPizarra.notificarCambioPizarra(
            partidoId, new CambioPizarraDTO("PUNTO_REGISTRADO", punto, pizarraActualizada));

        String mensaje = "Punto registrado";
        if (set != null && set.getEstado() == EstadoSet.FINALIZADO) {
            mensaje = "¡Set finalizado!";
            if (partido.getEstado() == EstadoPartido.FINALIZADO) {
                mensaje =
                    "¡Partido finalizado! Ganador: " + partido.getGanador().getEquipo().getNombreClub();
            }
        }

        return ConfirmacionDTO.ok(mensaje);
    }

    @Override
    @Transactional
    public PartidoDTO crearPartido(CrearPartidoDTO pedido) {
        Equipo local = buscarEquipo(pedido.equipoLocalId()), visitante = buscarEquipo(pedido.equipoVisitanteId());
        if (!local.isActivo()) {
            throw new ReglaDeNegocioException("El equipo está inactivo");
        }
        if (!visitante.isActivo()) {
            throw new ReglaDeNegocioException("El equipo está inactivo");
        }
        if (visitante.getId().equals(local.getId())) {
            throw new ReglaDeNegocioException("El equipo local y el equipo visitante no pueden ser el mismo");
        }
        int cantSets = pedido.cantSets() == null ? 5 : pedido.cantSets();
        Partido partido = new Partido(pedido.fechaHora(), local, visitante, cantSets);
        partidoRepo.guardar(partido);
        return this.aDTO(partido, local, visitante);
    }

    @Override
    public List<PartidoDTO> listarPartidos(String estado, LocalDate fecha){
        EstadoPartido estadoFiltro = estado == null ? null : parsearEstado(estado);
        Stream<Partido> p = partidoRepo.buscarTodos().stream();
        if(estadoFiltro != null){
            p = p.filter(par -> par.getEstado() == estadoFiltro);
        }
        if(fecha!=null){
            p = p.filter(par -> par.getFechaHora().toLocalDate().equals(fecha));
        }
        return p.map(GestorPartido::aDTO).toList();
    }
    @Override
    public PartidoDTO obtenerPartido(UUID partidoId){
        Partido p = buscarPartido(partidoId);
        Lado local = p.getLados().get(0), visitante = p.getLados().get(1);
        return this.aDTO(p,local.getEquipo(),visitante.getEquipo());
    }


    @Override
    @Transactional
    public SustitucionRegistradaDTO registrarSustitucion(UUID partidoId, UUID setId, RegistrarSustitucionDTO pedido) {
        Partido p = buscarPartido(partidoId);
        SetPartido s = buscarSet(setId);
        if (!buscarPartidoIdDeSet(setId).equals(partidoId)) {
            throw new RecursoNoEncontradoException("Set no encontrado: " + setId);
        }
        Equipo e = p.getLados().stream()
                .map(Lado::getEquipo)
                .filter(equipo -> equipo.getId().equals(pedido.equipoId()))
                .findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "Equipo no encontrado en el partido: " + pedido.equipoId()));
        MiembroPlantel miembroEntra = e.getMiembrosActivos().stream()
                .filter(ma -> ma.jugador().getId().equals(pedido.jugadorEntraId()))
                .findFirst()
                .orElseThrow(() -> new ReglaDeNegocioException(
                        "El jugador no pertenece al equipo: " + pedido.jugadorEntraId()));
        MiembroPlantel miembroSale = e.getMiembrosActivos().stream()
                .filter(ma -> ma.jugador().getId().equals(pedido.jugadorSaleId()))
                .findFirst()
                .orElseThrow(() -> new ReglaDeNegocioException(
                        "El jugador no pertenece al equipo: " + pedido.jugadorSaleId()));
        TipoSustitucion tipo =
                (miembroEntra.posicion() == Posicion.LIBERO
                        || miembroSale.posicion() == Posicion.LIBERO)
                        ? TipoSustitucion.LIBERO
                        : TipoSustitucion.REGULAR;
        Sustitucion sus;
        try {
            sus = s.realizarSustitucion(
                    e, miembroEntra.jugador(), miembroSale.jugador(), tipo);
        } catch (IllegalStateException err) {
            throw new ReglaDeNegocioException(err.getMessage());
        }
        setRepo.guardar(s, p.getId());
        sustitucionRepo.guardar(sus, s.getId());
        return aDTO(sus, s.cambiosRestantes(e));
    }

    private EstadoPartido parsearEstado(String estado) {
        try {
            return EstadoPartido.valueOf(estado);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Estado de partido inválido: " + estado);
        }
    }

    private Partido buscarPartido(UUID partidoId) {
        return partidoRepo
            .buscarPorId(partidoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));
    }

    private SetPartido buscarSet(UUID setId) {
        return setRepo
            .buscarPorId(setId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Set no encontrado: " + setId));
    }

    private UUID buscarPartidoIdDeSet(UUID setId) {
        return setRepo
            .buscarPartidoId(setId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Set no encontrado: " + setId));
    }

    private Equipo buscarEquipo(UUID equipoId) {
        return equipoRepo
            .buscarPorId(equipoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Equipo no encontrado: " + equipoId));
    }

    private Jugador buscarJugador(UUID jugadorId) {
        return jugadorRepo
            .buscarPorId(jugadorId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Jugador no encontrado: " + jugadorId));
    }

    private Equipo buscarEquipoDelSet(SetPartido set, UUID equipoId) {
        // Distingue "no existe" (404 del repositorio) de "existe pero no juega este set"
        buscarEquipo(equipoId);
        return Stream.of(set.getMarcador().getLadoLocal(), set.getMarcador().getLadoVisitante())
            .filter(lado -> lado.getEquipo().getId().equals(equipoId))
            .map(Lado::getEquipo)
            .findFirst()
            .orElseThrow(
                () -> new RecursoNoEncontradoException("Equipo no encontrado en el set: " + equipoId));
    }

    private Equipo buscarEquipoDelPartido(Partido partido, UUID equipoId) {
        Equipo equipo = buscarEquipo(equipoId);
        return partido.getLados().stream()
            .filter(lado -> lado.getEquipo().getId().equals(equipoId))
            .map(Lado::getEquipo)
            .findFirst()
            .orElse(equipo);
    }

    private MiembroPlantelDTO toMiembroPlantelDTO(MiembroPlantel miembro) {
        Jugador jugador = miembro.jugador();
        return new MiembroPlantelDTO(
            jugador.getId(),
            jugador.getNombre(),
            jugador.getApellido(),
            jugador.getFechaNacimiento() != null ? jugador.getFechaNacimiento().toString() : null,
            miembro.posicion().name(),
            miembro.dorsal(),
            jugador.isActivo());
    }

    private AlineacionPreviewDTO toPreview(Alineacion alineacion) {
        Equipo equipo = alineacion.getEquipo();
        List<AlineacionPreviewDTO.JugadorEnPosicionDTO> jugadores =
            alineacion.getJugadoresEnCancha().stream()
                .map(alineacionJugador -> toJugadorEnPosicionDTO(equipo, alineacionJugador))
                .toList();

        return new AlineacionPreviewDTO(
            equipo.getId(), equipo.getNombreClub(), jugadores);
    }

    private AlineacionPreviewDTO.JugadorEnPosicionDTO toJugadorEnPosicionDTO(
        Equipo equipo, AlineacionJugador alineacionJugador) {
        Jugador jugador = alineacionJugador.getJugador();
        return new AlineacionPreviewDTO.JugadorEnPosicionDTO(
            jugador.getId(),
            jugador.getNombre(),
            jugador.getApellido(),
            equipo.dorsalDe(jugador),
            alineacionJugador.getPosicion(),
            alineacionJugador.isEsTitular());
    }

    private static PartidoDTO aDTO(Partido partido) {
        Lado local = partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.LOCAL)
                .findFirst()
                .orElseThrow();
        Lado visitante = partido.getLados().stream()
                .filter(l -> l.getTipo() == TipoLado.VISITANTE)
                .findFirst()
                .orElseThrow();
        return aDTO(partido, local.getEquipo(), visitante.getEquipo());
    }

    private static PartidoDTO aDTO(Partido partido, Equipo local, Equipo visitante) {
        return new PartidoDTO(partido.getId(), local.getId(), local.getNombreClub(), visitante.getId(), visitante.getNombreClub(), partido.getFechaHora(), partido.getEstado().toString());
    }
    
    private SustitucionRegistradaDTO aDTO(Sustitucion sus, int cambiosRestantes){
        return new SustitucionRegistradaDTO(sus.getId(), sus.getEquipo().getId(), sus.getJugadorSale().getId(), sus.getJugadorEntra().getId(), sus.getTipo().name(), cambiosRestantes);
    }
    
}
