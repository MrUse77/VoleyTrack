// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// El resumen consume el partido y la proyección del servicio; la suite
// detiene ambas consultas con proyecciones de prueba.
const datos = vi.hoisted(() => ({
  partido: undefined as Record<string, unknown> | undefined,
  errorPartido: null as unknown,
  pizarra: undefined as Record<string, unknown> | undefined,
  errorPizarra: null as unknown,
  pendiente: false,
}));

vi.mock("../../api/partidos", () => ({
  usePartido: () => ({ data: datos.partido, isPending: datos.pendiente, error: datos.errorPartido }),
  usePizarra: () => ({ data: datos.pizarra, isPending: datos.pendiente, error: datos.errorPizarra }),
}));

let matchId = "p1";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exacta,
    children,
    to,
    ...props
  }: { activeOptions?: unknown; children?: ReactNode; to: string } & ComponentPropsWithoutRef<"a">) => {
    void _exacta;
    return (
      <a href={to} {...props}>
        {children}
      </a>
    );
  },
  useParams: () => ({ id: matchId }),
}));

import { PostMatchSummaryPage } from "./PostMatchSummaryPage";

const valores = (puntos: number, extras: Partial<Record<string, number>> = {}) => ({
  ataques: 12,
  bloqueos: 5,
  saques: 3,
  errores: 4,
  puntosJugados: 48,
  recepciones: 9,
  erroresNoForzados: 6,
  erroresSaque: 2,
  puntos,
  ataquePorcentaje: 42,
  ...extras,
});

const estadisticasDe = (puntosLocal: number, puntosVisitante: number) => ({
  sets: [
    {
      numeroSet: 1,
      esTieBreak: false,
      estado: "FINALIZADO",
      equipoLocal: { totales: valores(puntosLocal) },
      equipoVisitante: { totales: valores(puntosVisitante) },
    },
    {
      numeroSet: 2,
      esTieBreak: false,
      estado: "FINALIZADO",
      equipoLocal: { totales: valores(21) },
      equipoVisitante: { totales: valores(25) },
    },
    {
      numeroSet: 3,
      esTieBreak: false,
      estado: "FINALIZADO",
      equipoLocal: { totales: valores(25) },
      equipoVisitante: { totales: valores(20) },
    },
  ],
  equipoLocal: {
    equipoId: "e1",
    nombre: "Rosario Central Vóley",
    totales: valores(71, { ataques: 30 }),
    jugadores: [
      { jugadorId: "jl1", nombre: "Camila", apellido: "Sosa", valores: valores(24) },
      { jugadorId: "jl2", nombre: "Lucía", apellido: "Álvarez", valores: valores(18) },
    ],
  },
  equipoVisitante: {
    equipoId: "e2",
    nombre: "Club Atlético San Jorge",
    totales: valores(68),
    jugadores: [
      { jugadorId: "jv1", nombre: "Iara", apellido: "Molina", valores: valores(20) },
    ],
  },
});

function siembra() {
  datos.partido = {
    id: "p1",
    equipoLocalNombre: "Rosario Central Vóley",
    equipoVisitanteNombre: "Club Atlético San Jorge",
    estado: "FINALIZADO",
  };
  datos.errorPartido = null;
  datos.pizarra = {
    equipoLocal: { id: "e1", nombre: "Rosario Central Vóley" },
    equipoVisitante: { id: "e2", nombre: "Club Atlético San Jorge" },
    setsLocal: 2,
    setsVisitante: 1,
    estadoPartido: "FINALIZADO",
    estadisticas: estadisticasDe(25, 23),
  };
  datos.errorPizarra = null;
}

function renderSummary(id = "p1") {
  matchId = id;
  return renderToStaticMarkup(<PostMatchSummaryPage />);
}

describe("PostMatchSummaryPage", () => {
  beforeEach(() => {
    matchId = "p1";
    siembra();
  });

  it("presenta el marcador final por sets con los nombres reales", () => {
    const html = renderSummary();

    expect(html).toContain("Resumen · Rosario Central Vóley vs Club Atlético San Jorge");
    expect(html).toContain("Finalizado");
    expect(html).toContain("Marcador final");
    expect(html).toContain("2 – 1");
    expect(
      html.includes('aria-label="Marcador final: Rosario Central Vóley 2 sets, Club Atlético San Jorge 1 sets"'),
    ).toBe(true);
  });

  it("arma los resultados por set con los puntos de la proyección", () => {
    const html = renderSummary();

    expect(html).toContain("Resultados por set");
    expect(html).toContain("25 – 23");
    expect(html).toContain("21 – 25");
    expect(html).toContain("25 – 20");
    expect(html).toContain("Ganó Rosario Central Vóley");
    expect(html).toContain("Ganó Club Atlético San Jorge");
  });

  it("muestra las estadísticas de ambos equipos", () => {
    const html = renderSummary();

    expect(html).toContain("Estadísticas del partido");
    for (const metrica of ["Ataques", "Bloqueos", "Saques directos", "Recepciones", "Errores no forzados", "Errores de saque", "Errores", "Puntos"]) {
      expect(html).toContain(metrica);
    }
    expect(html).toContain("30");
    expect(html).toContain("12");
    expect(html).toContain("71");
    expect(html).toContain("68");
  });

  it("deriva el máximo anotador de los puntos por jugador", () => {
    const html = renderSummary();

    expect(html).toContain("Máximo anotador");
    expect(html).toContain("Camila Sosa");
    expect(html).toContain("Rosario Central Vóley");
    expect(html).toContain("24 puntos en el partido.");
  });

  it("renderiza el estado de carga mientras llegan los datos", () => {
    datos.partido = undefined;
    datos.pizarra = undefined;
    datos.errorPartido = null;
    datos.errorPizarra = null;
    datos.pendiente = true;

    const html = renderSummary();

    // Con el partido y la proyección pendientes, la pantalla carga.
    expect(html).toContain("Cargando contenido");
  });

  it("mantiene el fallback de partido desconocido con el camino de vuelta", () => {
    datos.partido = undefined;
    datos.pendiente = false;
    datos.errorPartido = new Error("Partido inexistente");
    const html = renderSummary("unknown-match");

    expect(html).toContain("Partido no encontrado");
    expect(html).toContain('href="/admin/matches"');
    expect(html).toContain('role="status"');
  });

  it("informa que la proyección todavía no está disponible", () => {
    datos.pizarra = undefined;
    datos.errorPizarra = new Error("Proyección pendiente");
    const html = renderSummary();

    expect(html).toContain("Resumen no disponible");
    expect(html).toContain("Proyección pendiente");
  });

  it("deja los caminos de cierre hacia el listado y la vista pública", () => {
    const html = renderSummary();

    expect(html).toContain("Acciones de cierre");
    expect(html).toContain('href="/admin/matches"');
    expect(html).toContain("Volver a partidos");
    expect(html).toContain('href="/matches/p1/live"');
    expect(html).toContain("Abrir vista pública");
  });
});
