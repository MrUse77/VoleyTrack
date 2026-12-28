/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { equiposPrueba, partidosPrueba, plantelBoca, plantelRiver, pizarraFinalizado } from "./datosPrueba";
import { TeamsPage } from "./TeamsPage";

let search: Record<string, unknown> = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string }) => {
    // `activeOptions` is the exactness option the app's own Link
    // (components/navigation/NavigationLink) always passes; a plain anchor has no such
    // attribute, so the option is consumed here instead of leaking into the markup.
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search }),
  useNavigate: () => () => {},
}));

// Datos reales: catálogo de equipos, plantel por equipo, listado de partidos
// y pizarras de los finalizados para el récord.
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
  usePlanteles: vi.fn<(...args: any[]) => any>(),
}));
const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
  usePizarras: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/equipos", () => apiEquipos);
vi.mock("../../api/partidos", () => apiPartidos);

function renderTeams(next: Record<string, unknown> = {}) {
  search = next;
  return renderToStaticMarkup(<TeamsPage />);
}

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

function preparar({ equipos = equiposPrueba, finalizadosCargados = true } = {}) {
  apiEquipos.useEquipos.mockReturnValue(ok(equipos));
  apiEquipos.usePlanteles.mockImplementation((ids: string[]) =>
    ids.map((id) => ok(id === equiposPrueba[0].id ? plantelRiver : id === equiposPrueba[1].id ? plantelBoca : [])),
  );
  apiPartidos.usePartidos.mockReturnValue(ok(partidosPrueba));
  apiPartidos.usePizarras.mockImplementation((ids: string[]) =>
    ids.map(() => (finalizadosCargados ? ok(pizarraFinalizado) : { data: undefined, isPending: false, error: null })),
  );
}

beforeEach(() => {
  search = {};
  preparar();
});

describe("public teams list", () => {
  it("renders the design's table with column-header semantics and a linked team cell", () => {
    const html = renderTeams();

    expect(html).toContain('data-testid="teams-page-content"');
    expect(html).toContain("<table");
    expect(html.match(/scope="col"/g)).toHaveLength(4);
    for (const heading of ["Equipo", "Torneo", "Jugadores", "PG / PP"]) {
      expect(html).toContain(heading);
    }
    // Design: voleytrack-equipos.html marks the `PG / PP` column `.num`.
    expect(html).toContain("font-mono tabular-nums text-right");

    for (const equipo of equiposPrueba) {
      expect(html).toContain(equipo.nombreClub);
      expect(html).toContain(`href="/teams/${equipo.id}"`);
    }

    // El plantel real da la columna Jugadores; el récord viene de la pizarra
    // del partido finalizado (3-1 → 1 / 0 para el ganador y 0 / 1 para el
    // rival), y la columna Torneo sin datos del MVP muestra la raya.
    expect(html).toContain(">2</td>");
    expect(html).toContain(">1 / 0</td>");
    expect(html).toContain(">0 / 1</td>");
    expect(html).toContain(">—</td>");
  });

  it("reports the filtered result count with the design's own footer copy", () => {
    expect(renderTeams()).toMatch(
      /data-testid="teams-results-count"><strong[^>]*>4<\/strong> equipos/,
    );
  });

  it("renders the design's empty state when the catalog is empty", () => {
    preparar({ equipos: [] });
    const html = renderTeams();

    expect(html).toContain("No hay equipos");
    expect(html).not.toContain("<table");
  });

  it("renders loading and error states from the data layer", () => {
    apiEquipos.useEquipos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(renderTeams()).toContain("Cargando contenido");

    apiEquipos.useEquipos.mockReturnValue({ data: undefined, isPending: false, error: new Error("El catálogo falló") });
    expect(renderTeams()).toContain("El catálogo falló");
  });
});
