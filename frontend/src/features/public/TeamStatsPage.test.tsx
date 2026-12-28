/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { equiposPrueba, plantelRiver, RIVER } from "./datosPrueba";
import { TeamStatsPage } from "./TeamStatsPage";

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

function preparar({ equipoError = null as unknown } = {}) {
  apiEquipos.useEquipo.mockReturnValue(
    equipoError ? { data: undefined, isPending: false, error: equipoError } : ok(equiposPrueba[0]),
  );
  apiEquipos.usePlantel.mockReturnValue(ok(plantelRiver));
  apiPartidos.usePartidos.mockReturnValue(ok([]));
  apiPartidos.usePizarras.mockReturnValue([]);
}

beforeEach(() => {
  teamId = RIVER;
  preparar();
});

describe("public team stats", () => {
  it("keeps the shared identity and Estadísticas route semantics", () => {
    const html = renderToStaticMarkup(<TeamStatsPage />);

    expect(html).toContain('data-testid="team-hero"');
    expect(html).toContain('data-testid="team-tabs"');
    expect(html).toContain("River Plate");
    for (const suffix of ["", "/roster", "/matches", "/stats"]) {
      expect(html).toContain(`href="/teams/${RIVER}${suffix}"`);
    }
    expect(html).toContain(`href="/teams/${RIVER}/stats" aria-current="page"`);
  });

  it("renders the honest stats fallback: no aggregate is published per team", () => {
    const html = renderToStaticMarkup(<TeamStatsPage />);

    expect(html).toContain("Estadísticas del Equipo");
    expect(html).toContain("No hay estadísticas agregadas publicadas para este equipo.");
    expect(html).not.toContain('data-testid="team-stats-leaderboard"');
    expect(html).not.toContain('data-testid="team-stats-filter"');
  });

  it("renders the unknown-team fallback with the data layer's message", () => {
    preparar({ equipoError: new Error("No se encontró el equipo solicitado") });
    const html = renderToStaticMarkup(<TeamStatsPage />);

    expect(html).toContain('data-testid="team-not-found"');
    expect(html).toContain("No se encontró el equipo solicitado");
  });

  it("renders the loading state while the data layer resolves", () => {
    apiEquipos.useEquipo.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiEquipos.usePlantel.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });

    expect(renderToStaticMarkup(<TeamStatsPage />)).toContain("Cargando contenido");
  });
});
