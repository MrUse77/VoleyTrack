/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  equiposPrueba,
  partidoEnCurso,
  partidoFinalizado,
  partidoProximoHoy,
  plantelRiver,
  pizarraFinalizado,
  RIVER,
} from "./datosPrueba";
import { TeamDetailPage } from "./TeamDetailPage";

let teamId = RIVER;

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string }) => {
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search: {} }),
  useParams: () => ({ id: teamId }),
}));

const apiEquipos = vi.hoisted(() => ({
  useEquipo: vi.fn<(...args: any[]) => any>(),
  usePlantel: vi.fn<(...args: any[]) => any>(),
}));
const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
  usePizarras: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/equipos", () => apiEquipos);
vi.mock("../../api/partidos", () => apiPartidos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

const partidosDelEquipo = [partidoFinalizado, partidoProximoHoy, partidoEnCurso];

function preparar({ equipoError = null as unknown, partidos = partidosDelEquipo, conPizarra = true } = {}) {
  apiEquipos.useEquipo.mockReturnValue(
    equipoError ? { data: undefined, isPending: false, error: equipoError } : ok(equiposPrueba[0]),
  );
  apiEquipos.usePlantel.mockReturnValue(ok(plantelRiver));
  apiPartidos.usePartidos.mockReturnValue(ok(partidos));
  apiPartidos.usePizarras.mockImplementation((ids: string[]) =>
    ids.map((id) => (conPizarra && id === partidoFinalizado.id ? ok(pizarraFinalizado) : ok(undefined))),
  );
}

beforeEach(() => {
  teamId = RIVER;
  preparar();
});

describe("public team detail", () => {
  it("renders the canonical shared identity, overview tab, and safe desktop geometry", () => {
    const html = renderToStaticMarkup(<TeamDetailPage />);

    expect(html).toContain('data-testid="team-hero"');
    expect(html).toContain('data-testid="team-tabs"');
    expect(html).toContain('data-testid="team-overview-grid"');
    expect(html).toContain("River Plate");
    expect(html).toContain("RP");
    expect(html).toContain("EQUIPO");
    expect(html).toContain("Entrenador: M. Méndez");
    expect(html).toContain("min-[1416px]:grid-cols-[536px_540px]");
    expect(html).toContain(`href="/teams/${RIVER}" aria-current="page"`);
    // Sin agregados de torneo: métricas del héroe en "—".
    expect(html.match(/>—<\/dd>/g)).toHaveLength(3);
  });

  it("reconciles the design's four tabs", () => {
    const html = renderToStaticMarkup(<TeamDetailPage />);

    for (const label of ["Detalle", "Plantel (2)", "Partidos", "Estadísticas"]) {
      expect(html).toContain(label);
    }
  });

  it("renders the Rendimiento Últimos 5 treatment with the real results", () => {
    const html = renderToStaticMarkup(<TeamDetailPage />);

    expect(html).toContain('data-testid="team-overview-performance"');
    expect(html).toContain("Rendimiento");
    expect(html).toContain("ÚLTIMOS 5");
    // Resultado real de la pizarra del finalizado + estados de los demás.
    expect(html).toContain("V 3-1");
    expect(html).toContain("PRÓXIMO");
    expect(html).toContain("EN VIVO");
    expect(html).not.toContain("/ partido");
  });

  it("keeps an honest overview: stats block without data, roster and recent matches real", () => {
    const html = renderToStaticMarkup(<TeamDetailPage />);

    expect(html).toContain("Estadísticas no disponibles para este equipo.");
    expect(html).toContain("Estadísticas del equipo");
    expect(html).toContain('data-testid="team-overview-recent-matches"');
    expect(html).toContain("Últimos partidos");
    // Últimos partidos reales, con enlace vivo solo para el partido en curso.
    expect(html).toContain("River Plate vs Ciudad Voley");
    expect(html).toContain("River Plate vs Boca Juniors");
    expect(html).toContain(`href="/matches/${partidoEnCurso.id}/live"`);
    expect(html).toContain(">3 - 1<");

    expect(html).toContain('data-testid="team-overview-roster"');
    expect(html).toContain("Plantel y Estadísticas");
    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain("Martina Fernández");
  });

  it("renders the unknown-team fallback with the data layer's message", () => {
    preparar({ equipoError: new Error("No se encontró el equipo solicitado") });
    const html = renderToStaticMarkup(<TeamDetailPage />);

    expect(html).toContain('data-testid="team-not-found"');
    expect(html).toContain("No se encontró el equipo solicitado");
  });

  it("renders the loading state while the data layer resolves", () => {
    apiEquipos.useEquipo.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiEquipos.usePlantel.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });

    expect(renderToStaticMarkup(<TeamDetailPage />)).toContain("Cargando contenido");
  });
});
