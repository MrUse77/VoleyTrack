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
import { TeamMatchesPage } from "./TeamMatchesPage";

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

describe("public team matches", () => {
  it("keeps the shared identity and Partidos route semantics", () => {
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html).toContain('data-testid="team-hero"');
    expect(html).toContain('data-testid="team-tabs"');
    expect(html).toContain("River Plate");
    for (const suffix of ["", "/roster", "/matches", "/stats"]) {
      expect(html).toContain(`href="/teams/${RIVER}${suffix}"`);
    }
    expect(html).toContain(`href="/teams/${RIVER}/matches" aria-current="page"`);
  });

  it("renders the real match list with badges, dates and real scores", () => {
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html).toContain("Partidos del Equipo");
    expect(html).toContain('data-testid="team-matches-panel"');
    expect(html.match(/data-testid="team-match-row"/g)).toHaveLength(3);

    // Finalizado con pizarra: resultado real V con los sets de la pizarra.
    expect(html).toContain("VICTORIA");
    expect(html).toContain(">3 - 1<");
    // En curso: EN VIVO con enlace al detalle en vivo.
    expect(html).toContain("EN VIVO");
    expect(html).toContain(`href="/matches/${partidoEnCurso.id}/live"`);
    // Programado: PRÓXIMO sin resultado.
    expect(html).toContain("PRÓXIMO");
    expect(html).toContain("Programado");
  });

  it("links only the represented live route", () => {
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html.match(/href="\/matches\/[^"]+\/live"/g)).toHaveLength(1);
  });

  it("keeps the honest no-result row when a finished match has no pizarra yet", () => {
    preparar({ conPizarra: false });
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html).toContain("FINALIZADO");
    expect(html).toContain(">—<");
    expect(html).not.toContain("VICTORIA");
  });

  it("renders the unknown-team fallback with the data layer's message", () => {
    preparar({ equipoError: new Error("No se encontró el equipo solicitado") });
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html).toContain('data-testid="team-not-found"');
    expect(html).toContain("No se encontró el equipo solicitado");
  });

  it("renders the empty list for a team without matches", () => {
    preparar({ partidos: [] });
    const html = renderToStaticMarkup(<TeamMatchesPage />);

    expect(html).toContain("No hay partidos registrados para este equipo.");
  });

  it("renders the loading state while the data layer resolves", () => {
    apiEquipos.useEquipo.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiEquipos.usePlantel.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });

    expect(renderToStaticMarkup(<TeamMatchesPage />)).toContain("Cargando contenido");
  });
});
