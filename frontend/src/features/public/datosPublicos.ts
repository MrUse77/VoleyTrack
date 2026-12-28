// Adaptación de los DTO del backend a las formas de presentación que ya usan
// las pantallas públicas (cards de partido, recorrido del equipo, pizarra en
// vivo). Son funciones puras: ninguna pantalla inventa datos; lo que el
// backend no publica se queda en "—" o en el bloque "sin datos" de cada
// pantalla.

import { etiquetaPosicion, type EquipoDTO, type MiembroPlantelDTO } from "../../api/equipos";
import type { JugadorDTO } from "../../api/jugadores";
import type { EstadoPartido, PartidoDTO } from "../../api/partidos";
import type { EstadisticaEquipoDTO, PizarraEnVivoDTO } from "../../api/pizarra";
import type {
  LiveMatchDetailFixture,
  LiveMatchEventFixture,
  LivePlayerStatFixture,
  LiveRosterPlayerFixture,
  LiveSetFixture,
  LiveTeamRosterFixture,
  LiveTeamRotationFixture,
  LiveTeamStatFixture,
  MatchFixture,
  MatchStatus,
} from "../../fixtures/types";
import type { TeamMatchRow, TeamRosterRow } from "./TeamJourney";
import { fechaHoraEtiqueta } from "./formato";

/** La palabra del diseño para cada estado del backend. */
export function palabraEstado(estado: EstadoPartido): string {
  if (estado === "EN_CURSO") return "En curso";
  if (estado === "FINALIZADO") return "Finalizado";
  return "Programado";
}

/** El vocabulario visual de las píldoras de estado (programado / en vivo / finalizado). */
export function estadoDeVista(partido: PartidoDTO): MatchStatus {
  if (partido.estado === "EN_CURSO") return "live";
  if (partido.estado === "FINALIZADO") return "finished";
  return "upcoming";
}

/** Card de partido para listados y destacados. La proyección de listado no
 * trae resultado de sets, así que el marcador queda en "—" (la card del
 * diseño ya trata ese caso con la raya). */
export function partidoAVista(partido: PartidoDTO): MatchFixture {
  return {
    id: partido.id,
    status: estadoDeVista(partido),
    tournamentId: "",
    homeTeamId: partido.equipoLocalId,
    homeTeamName: partido.equipoLocalNombre,
    awayTeamId: partido.equipoVisitanteId,
    awayTeamName: partido.equipoVisitanteNombre,
    scheduledLabel: fechaHoraEtiqueta(partido.fechaHora),
    venue: "",
    badgeLabel: palabraEstado(partido.estado).toUpperCase(),
    score: null,
  };
}

export type ContextoEquipoVista = {
  equipo: EquipoDTO;
  plantel: readonly MiembroPlantelDTO[];
};

/** El contexto que comparte el recorrido del equipo: identidad real del equipo
 * y plantel real; sin agregados de torneo (fuera del MVP) el detalle queda
 * ausente y el héroe muestra "—" en sus métricas. */
export function contextoEquipo({ equipo, plantel }: ContextoEquipoVista) {
  return {
    team: {
      id: equipo.id,
      name: equipo.nombreClub,
      city: "",
      coach: equipo.entrenador ?? "",
      category: "",
      rosterPlayerIds: plantel.map((miembro) => miembro.id),
    },
    detail: undefined,
  } as const;
}

/** Filas del plantel con los datos reales de la membresía; las cuatro columnas
 * de estadísticas del diseño se muestran en "—" hasta que exista un agregado. */
export function filasPlantel(plantel: readonly MiembroPlantelDTO[]): readonly TeamRosterRow[] {
  return plantel.map((miembro) => ({
    player: {
      id: miembro.id,
      fullName: `${miembro.nombre} ${miembro.apellido}`,
      number: miembro.dorsal,
      position: miembro.posicion,
      detailId: miembro.id,
    },
  }));
}

/** Filas de los partidos del equipo: el estado en palabras y, cuando hay
 * pizarra del partido finalizado, el resultado real (V/D con los sets). La
 * proyección de listado no publica marcador: sin pizarra, la fila queda en
 * FINALIZADO/PRÓXIMO sin resultado. */
export function filasPartidosEquipo(
  partidos: readonly PartidoDTO[],
  equipoId: string,
  pizarras?: ReadonlyMap<string, PizarraEnVivoDTO>,
): readonly TeamMatchRow[] {
  return partidos
    .filter((partido) => partido.equipoLocalId === equipoId || partido.equipoVisitanteId === equipoId)
    .map((partido) => {
      const pizarra = pizarras?.get(partido.id);
      const esLocal = partido.equipoLocalId === equipoId;
      let resultLabel: string;
      let score: MatchFixture["score"] = null;

      if (partido.estado === "EN_CURSO") {
        resultLabel = "EN VIVO";
      } else if (partido.estado === "PROGRAMADO") {
        resultLabel = "PRÓXIMO";
      } else if (pizarra) {
        score = { home: pizarra.setsLocal, away: pizarra.setsVisitante };
        if (pizarra.setsLocal === pizarra.setsVisitante) {
          resultLabel = "FINALIZADO";
        } else {
          const gano = pizarra.setsLocal > pizarra.setsVisitante ? esLocal : !esLocal;
          resultLabel = gano ? "VICTORIA" : "DERROTA";
        }
      } else {
        resultLabel = "FINALIZADO";
      }

      return {
        match: { ...partidoAVista(partido), score },
        resultLabel,
        contextLabel: fechaHoraEtiqueta(partido.fechaHora),
      };
    });
}

export type ResultadoPorEquipo = Readonly<{
  jugados: number;
  ganados: number;
  perdidos: number;
  setsFavor: number;
  setsContra: number;
}>;

/** Récord por equipo a partir de las pizarras de los partidos finalizados:
 * gana el equipo con más sets de la pizarra. */
export function recordPorEquipo(
  partidos: readonly PartidoDTO[],
  pizarras: readonly (PizarraEnVivoDTO | undefined)[],
): Map<string, ResultadoPorEquipo> {
  const records = new Map<string, ResultadoPorEquipo>();
  const finalizados = partidos.filter((partido) => partido.estado === "FINALIZADO");

  finalizados.forEach((_partido, indice) => {
    const pizarra = pizarras[indice];
    if (!pizarra || pizarra.setsLocal === pizarra.setsVisitante) return;

    const ganadorId =
      pizarra.setsLocal > pizarra.setsVisitante ? pizarra.equipoLocal.id : pizarra.equipoVisitante.id;
    const perdedorId =
      ganadorId === pizarra.equipoLocal.id ? pizarra.equipoVisitante.id : pizarra.equipoLocal.id;
    const ganadorSets = Math.max(pizarra.setsLocal, pizarra.setsVisitante);
    const perdedorSets = Math.min(pizarra.setsLocal, pizarra.setsVisitante);

    for (const [id, ganado] of [[ganadorId, true], [perdedorId, false]] as const) {
      const previo = records.get(id) ?? { jugados: 0, ganados: 0, perdidos: 0, setsFavor: 0, setsContra: 0 };
      records.set(id, {
        jugados: previo.jugados + 1,
        ganados: previo.ganados + (ganado ? 1 : 0),
        perdidos: previo.perdidos + (ganado ? 0 : 1),
        setsFavor: previo.setsFavor + (ganado ? ganadorSets : perdedorSets),
        setsContra: previo.setsContra + (ganado ? perdedorSets : ganadorSets),
      });
    }
  });

  return records;
}

/** "4 / 1" — la columna PG / PP de los listados de equipos. */
export function recordEtiqueta(resultado: ResultadoPorEquipo | undefined): string | null {
  if (!resultado) return null;
  return `${resultado.ganados} / ${resultado.perdidos}`;
}

/** Membresías reales de un jugador (su dorsal y posición dentro de cada equipo). */
export function membresiasDeJugador(
  jugadorId: string,
  planteles: readonly { equipoId: string; equipoNombre: string; plantel: readonly MiembroPlantelDTO[] }[],
) {
  return planteles.flatMap(({ equipoId, equipoNombre, plantel }) =>
    plantel
      .filter((miembro) => miembro.id === jugadorId)
      .map((miembro) => ({
        equipoId,
        equipoNombre,
        posicion: miembro.posicion,
        dorsal: miembro.dorsal,
        activo: miembro.activo,
      })),
  );
}

/** Fila del listado público de jugadores: los datos que el backend publica
 * (identidad y membresías); altura y puntos agregados no existen todavía. Un
 * jugador con varias membresías aparece una vez, con la primera, pero el
 * filtro de equipo le llega por cualquiera de ellas. */
export function filasJugadores(
  jugadores: readonly JugadorDTO[],
  planteles: readonly { equipoId: string; equipoNombre: string; plantel: readonly MiembroPlantelDTO[] }[],
) {
  return jugadores.flatMap((jugador) => {
    const membresias = membresiasDeJugador(jugador.id, planteles);
    const membresia = membresias.at(0);
    if (!membresia) return [];
    return [{
      id: jugador.id,
      fullName: `${jugador.nombre} ${jugador.apellido}`,
      number: membresia.dorsal,
      teamId: membresia.equipoId,
      teamName: membresia.equipoNombre,
      position: membresia.posicion,
      membresias,
      heightLabel: null,
      points: null,
    }];
  });
}

// --- Pizarra en vivo --------------------------------------------------------

const ETIQUETAS_FUNDAMENTO: Record<string, string> = {
  SAQUE: "Saque",
  ATAQUE: "Ataque",
  BLOQUEO: "Bloqueo",
  DEFENSA: "Defensa",
  RECEPCION: "Recepción",
  ERROR_NO_FORZADO: "Error no forzado",
  ERROR_SAQUE: "Error de saque",
};

export function etiquetaFundamento(fundamento: string): string {
  return ETIQUETAS_FUNDAMENTO[fundamento] ?? fundamento;
}

/** Rotación no publicada: la cancha se muestra sin jugadores en posición. */
function rotacionVacia(equipo: { id: string; nombre: string }): LiveTeamRotationFixture {
  return { teamId: equipo.id, teamName: equipo.nombre, positions: [] };
}

function jugadoresConEstadisticas(
  estadisticas: EstadisticaEquipoDTO | undefined,
  plantel: readonly MiembroPlantelDTO[],
): LiveRosterPlayerFixture[] {
  if (!estadisticas) return [];

  return estadisticas.jugadores.map((jugador) => {
    const membresia = plantel.find((miembro) => miembro.id === jugador.jugadorId);
    return {
      playerName: `${jugador.nombre} ${jugador.apellido}`,
      number: membresia?.dorsal ?? 0,
      role: membresia ? etiquetaPosicion(membresia.posicion) : "",
      points: jugador.valores.puntos,
      attackPercent: jugador.valores.ataquePorcentaje,
      blocks: jugador.valores.bloqueos,
      aces: jugador.valores.saques,
    };
  });
}

function eventosDePizarra(
  pizarra: PizarraEnVivoDTO,
): LiveMatchEventFixture[] {
  return [...pizarra.ultimosEventos]
    .reverse()
    .map((evento, indice) => {
      const esError = evento.tipoFundamento.startsWith("ERROR");
      return {
        id: `${evento.jugadorId}-${indice}`,
        time: "—",
        eventType: etiquetaFundamento(evento.tipoFundamento),
        playerName: evento.jugadorNombre,
        teamId: "",
        teamName: "",
        matchContext: pizarra.setActual ? `Set ${pizarra.setActual.numeroSet} · —` : "— · —",
        outcome: esError ? ("error" as const) : ("point" as const),
      };
    });
}

function estadisticasPorEquipo(pizarra: PizarraEnVivoDTO): LiveTeamStatFixture[] {
  const local = pizarra.estadisticas?.equipoLocal;
  const visitante = pizarra.estadisticas?.equipoVisitante;
  const filas: readonly { label: LiveTeamStatFixture["label"]; clave: "ataques" | "bloqueos" | "saques" | "erroresNoForzados" }[] = [
    { label: "Ataques punto", clave: "ataques" },
    { label: "Bloqueos punto", clave: "bloqueos" },
    { label: "Saques punto", clave: "saques" },
    { label: "Errores no forzados", clave: "erroresNoForzados" },
  ];

  return filas.map(({ label, clave }) => ({
    label,
    home: local?.totales?.[clave] ?? 0,
    away: visitante?.totales?.[clave] ?? 0,
  }));
}

function lideresAnotadores(pizarra: PizarraEnVivoDTO): LivePlayerStatFixture[] {
  if (!pizarra.estadisticas) return [];

  const candidatos = [
    { equipo: pizarra.equipoLocal, estadisticas: pizarra.estadisticas.equipoLocal },
    { equipo: pizarra.equipoVisitante, estadisticas: pizarra.estadisticas.equipoVisitante },
  ].flatMap(({ equipo, estadisticas }) =>
    estadisticas.jugadores.map((jugador) => ({
      playerName: `${jugador.nombre} ${jugador.apellido}`,
      teamId: equipo.id,
      teamName: equipo.nombre,
      puntos: jugador.valores.puntos,
    })),
  );

  return candidatos
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 3)
    .map((candidato, indice) => ({
      rank: indice + 1,
      playerName: candidato.playerName,
      teamId: candidato.teamId,
      teamName: candidato.teamName,
      points: candidato.puntos,
    }));
}

export type ContextoPizarra = {
  partido: PartidoDTO;
  pizarra: PizarraEnVivoDTO;
  plantelLocal: readonly MiembroPlantelDTO[];
  plantelVisitante: readonly MiembroPlantelDTO[];
};

/** La pizarra en vivo adaptada a la presentación compartida por `/live` y
 * `/matches/$id/live`. El historial de sets por número no está en la
 * proyección: la tabla muestra el set en juego; la alineación en cancha
 * todavía no es pública, así que la cancha se dibuja sin jugadores. */
export function detalleDePizarra({
  partido,
  pizarra,
  plantelLocal,
  plantelVisitante,
}: ContextoPizarra): LiveMatchDetailFixture {
  const setActual = pizarra.setActual;
  const setsDesdeStats: LiveSetFixture[] = (pizarra.estadisticas?.sets ?? []).map((set) => {
    const esActual = setActual?.numeroSet === set.numeroSet && set.estado === "EN_CURSO";
    return {
      number: set.numeroSet,
      home: esActual && setActual ? setActual.puntosLocal : set.equipoLocal.totales.puntos,
      away: esActual && setActual ? setActual.puntosVisitante : set.equipoVisitante.totales.puntos,
      status: set.estado === "FINALIZADO" ? "completed" : "current",
    };
  });
  const incluyeActual = setActual
    ? setsDesdeStats.some((set) => set.number === setActual.numeroSet)
    : true;
  const sets: readonly LiveSetFixture[] =
    setsDesdeStats.length > 0
      ? incluyeActual || !setActual
        ? setsDesdeStats
        : [
            ...setsDesdeStats,
            {
              number: setActual.numeroSet,
              home: setActual.puntosLocal,
              away: setActual.puntosVisitante,
              status: "current",
            },
          ]
      : setActual
        ? [{
            number: setActual.numeroSet,
            home: setActual.puntosLocal,
            away: setActual.puntosVisitante,
            status: "current",
          }]
        : [];

  return {
    match: partidoAVista(partido),
    tournamentName: "",
    servingTeamId: pizarra.equipoSaqueId ?? "",
    currentScore: {
      home: setActual?.puntosLocal ?? 0,
      away: setActual?.puntosVisitante ?? 0,
    },
    homeSetsWon: pizarra.setsLocal,
    awaySetsWon: pizarra.setsVisitante,
    setTargetPoints: setActual?.limitePuntos,
    sets,
    rotations: [
      rotacionVacia(pizarra.equipoLocal),
      rotacionVacia(pizarra.equipoVisitante),
    ],
    rosters: [
      {
        teamId: pizarra.equipoLocal.id,
        teamName: pizarra.equipoLocal.nombre,
        players: jugadoresConEstadisticas(pizarra.estadisticas?.equipoLocal, plantelLocal),
      },
      {
        teamId: pizarra.equipoVisitante.id,
        teamName: pizarra.equipoVisitante.nombre,
        players: jugadoresConEstadisticas(pizarra.estadisticas?.equipoVisitante, plantelVisitante),
      },
    ] as readonly [LiveTeamRosterFixture, LiveTeamRosterFixture],
    events: eventosDePizarra(pizarra),
    playerLeaders: lideresAnotadores(pizarra),
    teamStats: estadisticasPorEquipo(pizarra),
  };
}
