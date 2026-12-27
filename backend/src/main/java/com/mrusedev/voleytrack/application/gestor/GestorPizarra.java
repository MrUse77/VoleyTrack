package com.mrusedev.voleytrack.application.gestor;

import com.mrusedev.voleytrack.application.dto.out.EstadisticaEquipoDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaJugadorDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaSetDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticaValoresDTO;
import com.mrusedev.voleytrack.application.dto.out.EstadisticasPartidoDTO;
import com.mrusedev.voleytrack.application.dto.out.PizarraEnVivoDTO;
import com.mrusedev.voleytrack.application.exception.RecursoNoEncontradoException;
import com.mrusedev.voleytrack.application.port.in.GestorPizarraPort;
import com.mrusedev.voleytrack.application.port.out.PartidoRepositoryPort;
import com.mrusedev.voleytrack.domain.Equipo;
import com.mrusedev.voleytrack.domain.Estadistica;
import com.mrusedev.voleytrack.domain.Evento;
import com.mrusedev.voleytrack.domain.Jugador;
import com.mrusedev.voleytrack.domain.Lado;
import com.mrusedev.voleytrack.domain.Partido;
import com.mrusedev.voleytrack.domain.SetPartido;
import com.mrusedev.voleytrack.domain.TipoFundamento;
import com.mrusedev.voleytrack.domain.TipoLado;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

import static java.util.stream.Collectors.flatMapping;

/**
 * Experto en Información de la proyección "pizarra en vivo" (RF-13, RF-14): sabe cómo se ve el
 * estado de un partido, sin enviarlo ni persistirlo.
 */
@Service
public class GestorPizarra implements GestorPizarraPort {

    private final PartidoRepositoryPort partidoRepo;

    public GestorPizarra(PartidoRepositoryPort partidoRepo) {
        this.partidoRepo = partidoRepo;
    }

    @Override
    public PizarraEnVivoDTO obtenerPizarra(UUID partidoId) {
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

        SetPartido setActual = partido.getSetActual();
        PizarraEnVivoDTO.SetActualDTO setActualDTO =
            setActual == null
                ? null
                : new PizarraEnVivoDTO.SetActualDTO(
                    setActual.getNumeroSet(),
                    setActual.isEsTieBreak(),
                    setActual.getMarcador().getLimitePuntos(),
                    setActual.getMarcador().getPuntos(setActual.getMarcador().getLadoLocal()),
                    setActual.getMarcador().getPuntos(setActual.getMarcador().getLadoVisitante()));

        UUID equipoSaqueId =
            setActual != null && setActual.getSaque() != null ? setActual.getSaque().getId() : null;

        String estadoSet = setActual == null ? null : setActual.getEstado().name();

        return new PizarraEnVivoDTO(
            new PizarraEnVivoDTO.EquipoPizarraDTO(
                ladoLocal.getEquipo().getId(), ladoLocal.getEquipo().getNombreClub()),
            new PizarraEnVivoDTO.EquipoPizarraDTO(
                ladoVisitante.getEquipo().getId(), ladoVisitante.getEquipo().getNombreClub()),
            contarSetsGanados(partido, TipoLado.LOCAL),
            contarSetsGanados(partido, TipoLado.VISITANTE),
            setActualDTO,
            equipoSaqueId,
            partido.getEstado().name(),
            estadoSet,
            ultimosEventos(partido));
    }

    private int contarSetsGanados(Partido partido, TipoLado tipo) {
        return (int)
            partido.getSets().stream()
                .filter(s -> s.getMarcador().getGanador() != null)
                .filter(s -> s.getMarcador().getGanador().getTipo() == tipo)
                .count();
    }

    private List<PizarraEnVivoDTO.EventoPizarraDTO> ultimosEventos(Partido partido) {
        List<PizarraEnVivoDTO.EventoPizarraDTO> eventos = new ArrayList<>();
        for (SetPartido set : partido.getSets()) {
            if (set.getEventos() == null) {
                continue;
            }
            for (Evento evento : set.getEventos()) {
                Jugador jugador = evento.getJugador();
                eventos.add(
                    new PizarraEnVivoDTO.EventoPizarraDTO(
                        jugador != null ? jugador.getId() : null,
                        jugador != null ? jugador.getNombre() + " " + jugador.getApellido() : null,
                        evento.getTipoFundamento().name()));
            }
        }
        int desde = Math.max(0, eventos.size() - 10);
        return List.copyOf(eventos.subList(desde, eventos.size()));
    }

    private Map<UUID, Map<UUID, Estadistica>> mapaEquipos(UUID localId, UUID visitanteId) {
        Map<UUID, Map<UUID, Estadistica>> mapa = new LinkedHashMap<>();
        mapa.put(localId, new LinkedHashMap<>());
        mapa.put(visitanteId, new LinkedHashMap<>());
        return mapa;
    }

    private void acumularEnMapa(Evento eve, SetPartido set, Map<UUID, Map<UUID, Estadistica>> acum) {
        if (eve.getEquipo() == null || eve.getJugador() == null) {
            return;
        }
        Map<UUID, Estadistica> porJugador = acum.get(eve.getEquipo().getId());
        Jugador jugador = eve.getJugador();
        Estadistica stat = porJugador.computeIfAbsent(
            jugador.getId(),
            id -> new Estadistica(jugador, set));
        stat.incrementar(eve.getTipoFundamento());

    }

    private EstadisticaEquipoDTO equipoDTO(
        Equipo equipo, Map<UUID, Map<UUID, Estadistica>> porEquipo) {
        Map<UUID, Estadistica> porJugador = porEquipo.get(equipo.getId());
        List<EstadisticaJugadorDTO> jugadores = porJugador.values().stream()
            .map(stat -> new EstadisticaJugadorDTO(
                stat.getJugador().getId(),
                stat.getJugador().getNombre(),
                stat.getJugador().getApellido(),
                aValores(stat)))
            .toList();
        return new EstadisticaEquipoDTO(
            equipo.getId(), equipo.getNombreClub(), totales(porJugador), jugadores);
    }

    @Override
    public EstadisticasPartidoDTO obtenerEstadisticas(UUID partidoId) {
        Partido p = buscarPartido(partidoId);
        Equipo local = p.getLocal(), visitante = p.getVisitante();
        UUID localId = local.getId(), visitanteId = visitante.getId();
        Map<UUID, Map<UUID, Estadistica>> totalPartido = mapaEquipos(localId, visitanteId);
        List<EstadisticaSetDTO> setsDto = new ArrayList<>();


        for (SetPartido set : p.getSets()) {
            Map<UUID, Map<UUID, Estadistica>> porEquipoSet =
                mapaEquipos(localId, visitanteId);

            for (Evento eve : set.getEventos()) {
                acumularEnMapa(eve, set, porEquipoSet);
                acumularEnMapa(eve, set, totalPartido);
            }

            setsDto.add(aSetDTO(set, local, visitante, porEquipoSet));
        }
        EstadisticaEquipoDTO localTotal =
             equipoDTO(p.getLocal(), totalPartido);
        EstadisticaEquipoDTO visitanteTotal =
             equipoDTO(p.getVisitante(), totalPartido);
        return aDTO(p, setsDto, localTotal, visitanteTotal);
    }

    private void acumularEventos(
        List<Evento> eventos,
        SetPartido set,
        UUID localId,
        UUID visitanteId,
        Map<UUID, Map<UUID, Estadistica>> porEquipo) {

        for (Evento eve : eventos) {
            if (eve.getEquipo() == null || eve.getJugador() == null) {
                continue;
            }
            UUID equipoId = eve.getEquipo().getId();
            if (!equipoId.equals(localId) && !equipoId.equals(visitanteId)) {
                continue;
            }
            Map<UUID, Estadistica> porJugador = porEquipo.get(equipoId);
            Jugador jugador = eve.getJugador();
            Estadistica stat = porJugador.computeIfAbsent(
                jugador.getId(),
                id -> new Estadistica(jugador, set));
            stat.incrementar(eve.getTipoFundamento());
        }
    }


    private EstadisticaValoresDTO aValores(Estadistica stat) {
        return new EstadisticaValoresDTO(
            stat.getAtaques(),
            stat.getBloqueos(),
            stat.getSaques(),
            stat.getErrores(),
            0,
            stat.getRecepciones(),
            stat.getErroresNoForzados(),
            stat.getErroresSaque(),
            stat.getPuntos(),
            stat.getAtaquePorcentaje());
    }

    private EstadisticaValoresDTO totales(Map<UUID, Estadistica> stats) {
        int ataques = stats.values().stream().mapToInt(Estadistica::getAtaques).sum();
        int bloqueos = stats.values().stream().mapToInt(Estadistica::getBloqueos).sum();
        int saques = stats.values().stream().mapToInt(Estadistica::getSaques).sum();
        int recepciones = stats.values().stream().mapToInt(Estadistica::getRecepciones).sum();
        int erroresNoForzados = stats.values().stream().mapToInt(Estadistica::getErroresNoForzados).sum();
        int erroresSaque = stats.values().stream().mapToInt(Estadistica::getErroresSaque).sum();

        int errores = erroresNoForzados + erroresSaque;
        int puntos = ataques + bloqueos + saques;
        int ataquePorcentaje = puntos == 0 ? 0 : Math.round(ataques * 100f / puntos);

        return new EstadisticaValoresDTO(
            ataques, bloqueos, saques, errores, 0, recepciones, erroresNoForzados, erroresSaque,
            puntos, ataquePorcentaje);
    }


    private EstadisticaSetDTO aSetDTO(SetPartido set, Equipo local, Equipo visitante, Map<UUID, Map<UUID, Estadistica>> porEquipoSet) {
        return new EstadisticaSetDTO(set.getNumeroSet(), set.isEsTieBreak(), set.getEstado().toString(),equipoDTO(local, porEquipoSet), equipoDTO(visitante, porEquipoSet));

    }


    private EstadisticasPartidoDTO aDTO(Partido p, List<EstadisticaSetDTO> setsDTO, EstadisticaEquipoDTO local, EstadisticaEquipoDTO visitante) {

        return new EstadisticasPartidoDTO(p.getId(), local, visitante, setsDTO);
    }

    private Partido buscarPartido(UUID partidoId) {
        return partidoRepo
            .buscarPorId(partidoId)
            .orElseThrow(() -> new RecursoNoEncontradoException("Partido no encontrado: " + partidoId));
    }

}
