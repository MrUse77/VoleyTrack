import { describe, expect, it } from "vitest";
import type { PartidoDTO } from "../../api/partidos";
import type { PizarraEnVivoDTO } from "../../api/pizarra";
import type { MiembroPlantelDTO } from "../../api/equipos";
import {
  contextoEquipo,
  detalleDePizarra,
  estadoDeVista,
  etiquetaFundamento,
  filasJugadores,
  filasPartidosEquipo,
  filasPlantel,
  membresiasDeJugador,
  partidoAVista,
  palabraEstado,
  recordPorEquipo,
  recordEtiqueta,
} from "./datosPublicos";

const partido: PartidoDTO = {
  id: "p1",
  equipoLocalId: "e1",
  equipoLocalNombre: "River Plate",
  equipoVisitanteId: "e2",
  equipoVisitanteNombre: "Boca Juniors",
  fechaHora: "2026-03-15T20:30:00",
  estado: "EN_CURSO",
};

const pizarra: PizarraEnVivoDTO = {
  equipoLocal: { id: "e1", nombre: "River Plate" },
  equipoVisitante: { id: "e2", nombre: "Boca Juniors" },
  setsLocal: 2,
  setsVisitante: 1,
  setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
  equipoSaqueId: "e1",
  estadoPartido: "EN_CURSO",
  estadoSet: "EN_JUEGO",
  ultimosEventos: [
    { jugadorId: "j1", jugadorNombre: "Lucía Álvarez", tipoFundamento: "ATAQUE" },
    { jugadorId: "j2", jugadorNombre: "Martina Fernández", tipoFundamento: "ERROR_SAQUE" },
  ],
  estadisticas: {
    partidoId: "p1",
    equipoLocal: {
      equipoId: "e1",
      nombre: "River Plate",
      totales: {
        ataques: 12, bloqueos: 4, saques: 6, errores: 3, puntosJugados: 39,
        recepciones: 21, erroresNoForzados: 5, erroresSaque: 2, puntos: 22, ataquePorcentaje: 47,
      },
      jugadores: [
        {
          jugadorId: "j1",
          nombre: "Lucía",
          apellido: "Álvarez",
          valores: {
            ataques: 8, bloqueos: 3, saques: 4, errores: 1, puntosJugados: 20,
            recepciones: 10, erroresNoForzados: 2, erroresSaque: 1, puntos: 12, ataquePorcentaje: 45,
          },
        },
      ],
    },
    equipoVisitante: {
      equipoId: "e2",
      nombre: "Boca Juniors",
      totales: {
        ataques: 9, bloqueos: 2, saques: 3, errores: 4, puntosJugados: 33,
        recepciones: 18, erroresNoForzados: 7, erroresSaque: 3, puntos: 14, ataquePorcentaje: 38,
      },
      jugadores: [],
    },
    sets: [],
  },
};

const miembro: MiembroPlantelDTO = {
  id: "j1",
  nombre: "Lucía",
  apellido: "Álvarez",
  fechaNacimiento: "1999-04-12",
  posicion: "ARMADOR",
  dorsal: 7,
  activo: true,
};

describe("palabraEstado y estadoDeVista", () => {
  it("mapea el vocabulario del backend al visual del diseño", () => {
    expect(palabraEstado("EN_CURSO")).toBe("En curso");
    expect(palabraEstado("FINALIZADO")).toBe("Finalizado");
    expect(palabraEstado("PROGRAMADO")).toBe("Programado");
    expect(estadoDeVista(partido)).toBe("live");
    expect(estadoDeVista({ ...partido, estado: "FINALIZADO" })).toBe("finished");
    expect(estadoDeVista({ ...partido, estado: "PROGRAMADO" })).toBe("upcoming");
  });
});

describe("partidoAVista", () => {
  it("arma la card del partido con fecha y estado reales y marcador en raya", () => {
    const vista = partidoAVista(partido);

    expect(vista).toMatchObject({
      id: "p1",
      status: "live",
      homeTeamName: "River Plate",
      awayTeamName: "Boca Juniors",
      scheduledLabel: "15/03 · 20:30",
      badgeLabel: "EN CURSO",
      score: null,
    });
  });
});

describe("contexto/filas del equipo", () => {
  it("arma el contexto del equipo sin inventar agregados", () => {
    const context = contextoEquipo({
      equipo: { id: "e1", nombreClub: "River Plate", entrenador: "M. Méndez", activo: true },
      plantel: [miembro],
    });
    expect(context.detail).toBeUndefined();
    expect(context.team).toMatchObject({
      id: "e1",
      name: "River Plate",
      coach: "M. Méndez",
      rosterPlayerIds: ["j1"],
    });
  });

  it("arma filas de plantel con dorsal y posición reales", () => {
    const filas = filasPlantel([miembro]);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({
      player: { id: "j1", fullName: "Lucía Álvarez", number: 7, position: "ARMADOR", detailId: "j1" },
    });
  });

  it("arma filas de partidos del equipo con resultado real cuando hay pizarra", () => {
    const partidos = [partido, { ...partido, id: "p2", estado: "FINALIZADO" as const }];
    const pizarras = new Map([["p2", { ...pizarra, estadoPartido: "FINALIZADO", setActual: null }]]);

    const filas = filasPartidosEquipo(partidos, "e1", pizarras);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatchObject({ resultLabel: "EN VIVO" });
    expect(filas[1]).toMatchObject({ resultLabel: "VICTORIA", match: { score: { home: 2, away: 1 } } });

    // Para el equipo visitante es derrota.
    const filasVisitante = filasPartidosEquipo(partidos, "e2", pizarras);
    expect(filasVisitante[1]).toMatchObject({ resultLabel: "DERROTA" });
  });

  it("deja el finalizado sin resultado cuando todavía no hay pizarra", () => {
    const filas = filasPartidosEquipo([{ ...partido, estado: "FINALIZADO" }], "e1");
    expect(filas[0]).toMatchObject({ resultLabel: "FINALIZADO", match: { score: null } });
  });
});

describe("recordPorEquipo", () => {
  it("deriva el récord de las pizarras de los finalizados", () => {
    const finalizados = [{ ...partido, estado: "FINALIZADO" as const }];
    const records = recordPorEquipo(finalizados, [pizarra]);

    expect(records.get("e1")).toEqual({ jugados: 1, ganados: 1, perdidos: 0, setsFavor: 2, setsContra: 1 });
    expect(records.get("e2")).toEqual({ jugados: 1, ganados: 0, perdidos: 1, setsFavor: 1, setsContra: 2 });
    expect(recordEtiqueta(records.get("e1"))).toBe("1 / 0");
    expect(recordEtiqueta(undefined)).toBeNull();
  });
});

describe("membresías de jugadores", () => {
  it("lista las membresías reales del jugador en cada equipo", () => {
    const membresias = membresiasDeJugador("j1", [
      { equipoId: "e1", equipoNombre: "River Plate", plantel: [miembro] },
      { equipoId: "e2", equipoNombre: "Boca Juniors", plantel: [] },
    ]);

    expect(membresias).toHaveLength(1);
    expect(membresias[0]).toMatchObject({ equipoId: "e1", equipoNombre: "River Plate", posicion: "ARMADOR", dorsal: 7, activo: true });
  });

  it("arma filas del listado de jugadores con la primera membresía y todas para filtrar", () => {
    const filas = filasJugadores(
      [{ id: "j1", nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12", activo: true }],
      [
        { equipoId: "e1", equipoNombre: "River Plate", plantel: [miembro] },
        { equipoId: "e2", equipoNombre: "Boca Juniors", plantel: [{ ...miembro, dorsal: 3 }] },
      ],
    );

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ fullName: "Lucía Álvarez", number: 7, teamName: "River Plate" });
    expect(filas[0].membresias).toHaveLength(2);
  });
});

describe("detalleDePizarra", () => {
  it("adapta la pizarra a la presentación en vivo", () => {
    const detalle = detalleDePizarra({
      partido,
      pizarra,
      plantelLocal: [miembro],
      plantelVisitante: [],
    });

    expect(detalle.match.id).toBe("p1");
    expect(detalle.homeSetsWon).toBe(2);
    expect(detalle.awaySetsWon).toBe(1);
    expect(detalle.currentScore).toEqual({ home: 21, away: 18 });
    expect(detalle.sets).toEqual([{ number: 3, home: 21, away: 18, status: "current" }]);
    expect(detalle.servingTeamId).toBe("e1");
    // Eventos del más reciente al más viejo, con el fundamento en palabras.
    expect(detalle.events[0]).toMatchObject({ eventType: "Error de saque", outcome: "error" });
    expect(detalle.events[1]).toMatchObject({ eventType: "Ataque", outcome: "point" });
    // Estadísticas por equipo y top anotadores desde los totales reales.
    expect(detalle.teamStats[0]).toEqual({ label: "Ataques punto", home: 12, away: 9 });
    expect(detalle.teamStats[3]).toEqual({ label: "Errores no forzados", home: 5, away: 7 });
    expect(detalle.playerLeaders[0]).toMatchObject({ rank: 1, playerName: "Lucía Álvarez", points: 12 });
    // Roster individual con dorsal y rol del plantel real.
    expect(detalle.rosters[0].players).toEqual([
      { playerName: "Lucía Álvarez", number: 7, role: "Armador", points: 12, attackPercent: 45, blocks: 3, aces: 4 },
    ]);
    expect(detalle.setTargetPoints).toBe(25);
    expect(detalle.rosters[1].players).toEqual([]);
    // Rotaciones no publicadas: cancha sin jugadores inventados.
    expect(detalle.rotations[0]).toEqual({ teamId: "e1", teamName: "River Plate", positions: [] });
  });

  it("tolera la pizarra sin estadísticas y sin set en juego", () => {
    const detalle = detalleDePizarra({
      partido: { ...partido, estado: "FINALIZADO" },
      pizarra: { ...pizarra, estadoPartido: "FINALIZADO", setActual: null, estadisticas: null, equipoSaqueId: null },
      plantelLocal: [],
      plantelVisitante: [],
    });

    expect(detalle.sets).toEqual([]);
    expect(detalle.currentScore).toEqual({ home: 0, away: 0 });
    expect(detalle.teamStats.every((stat) => stat.home === 0 && stat.away === 0)).toBe(true);
    expect(detalle.playerLeaders).toEqual([]);
  });

  it("construye el historial de sets desde estadisticas.sets e incluye el tie-break target", () => {
    const setEstadisticaBase = {
      equipoLocal: pizarra.estadisticas!.equipoLocal,
      equipoVisitante: pizarra.estadisticas!.equipoVisitante,
    };
    const detalle = detalleDePizarra({
      partido,
      pizarra: {
        ...pizarra,
        setActual: { numeroSet: 5, esTieBreak: true, limitePuntos: 15, puntosLocal: 10, puntosVisitante: 8 },
        estadisticas: {
          ...pizarra.estadisticas!,
          sets: [
            {
              numeroSet: 1,
              esTieBreak: false,
              estado: "FINALIZADO",
              equipoLocal: { ...setEstadisticaBase.equipoLocal, totales: { ...setEstadisticaBase.equipoLocal.totales, puntos: 25 } },
              equipoVisitante: { ...setEstadisticaBase.equipoVisitante, totales: { ...setEstadisticaBase.equipoVisitante.totales, puntos: 20 } },
            },
            {
              numeroSet: 5,
              esTieBreak: true,
              estado: "EN_CURSO",
              equipoLocal: { ...setEstadisticaBase.equipoLocal, totales: { ...setEstadisticaBase.equipoLocal.totales, puntos: 9 } },
              equipoVisitante: { ...setEstadisticaBase.equipoVisitante, totales: { ...setEstadisticaBase.equipoVisitante.totales, puntos: 8 } },
            },
          ],
        },
      },
      plantelLocal: [miembro],
      plantelVisitante: [],
    });

    expect(detalle.sets).toEqual([
      { number: 1, home: 25, away: 20, status: "completed" },
      { number: 5, home: 10, away: 8, status: "current" },
    ]);
    expect(detalle.setTargetPoints).toBe(15);
  });

  it("no adjudica victoria ni derrota en empates de sets", () => {
    const empatada: PizarraEnVivoDTO = {
      ...pizarra,
      estadoPartido: "FINALIZADO",
      setActual: null,
      setsLocal: 0,
      setsVisitante: 0,
    };
    const finalizado = { ...partido, id: "p-empate", estado: "FINALIZADO" as const };
    const filas = filasPartidosEquipo([finalizado], "e2", new Map([["p-empate", empatada]]));
    expect(filas[0]).toMatchObject({ resultLabel: "FINALIZADO", match: { score: { home: 0, away: 0 } } });

    const records = recordPorEquipo([finalizado], [empatada]);
    expect(records.size).toBe(0);
  });
});

describe("etiquetaFundamento", () => {
  it("traduce los fundamentos del backend a palabras", () => {
    expect(etiquetaFundamento("ERROR_NO_FORZADO")).toBe("Error no forzado");
    expect(etiquetaFundamento("BLOQUEO")).toBe("Bloqueo");
    expect(etiquetaFundamento("OTRO")).toBe("OTRO");
  });
});
