/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOCA,
  RIVER,
  equiposPrueba,
  partidosPrueba,
  partidoFinalizado,
  plantelRiver,
} from "../public/datosPrueba";
import { AdminTeamsPage } from "./AdminTeamsPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    // `activeOptions` is the exactness option the app's own Link
    // (components/navigation/NavigationLink) always passes; a plain anchor has no such
    // attribute, so the option is consumed here instead of leaking into the markup.
    void _exactMarking;

    return <a {...props} href={to} />;
  },
  // El StateBoundary lee el estado simulado de la URL; fuera del router no hay.
  useLocation: () => ({ search: {} }),
}));

// El listado viene de la capa de datos: el catálogo de equipos con el plantel
// real y el récord derivado de las pizarras de los finalizados.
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

function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

// El plantel de River es el único con datos; el resto queda vacío para
// ejercitar la raya de la columna.
function sembrarDatos() {
  apiEquipos.useEquipos.mockReturnValue(ok(equiposPrueba));
  apiEquipos.usePlanteles.mockImplementation((ids: readonly string[]) =>
    ids.map((id) => ok(id === RIVER ? plantelRiver : id === BOCA ? [] : [])),
  );
  apiPartidos.usePartidos.mockReturnValue(ok(partidosPrueba));
  // Solo el finalizado tiene pizarra: el récord de River queda 1 / 0.
  apiPartidos.usePizarras.mockImplementation((ids: readonly string[]) =>
    ids.map((id) => (id === partidoFinalizado.id ? ok({ setsLocal: 3, setsVisitante: 1, equipoLocal: { id: RIVER, nombre: "River Plate" }, equipoVisitante: { id: "ciudad", nombre: "Ciudad Voley" } }) : ok(undefined))),
  );
}

describe("AdminTeamsPage", () => {
  beforeEach(() => {
    sembrarDatos();
  });

  it("renders the design's team columns over the real catalog", () => {
    const html = renderToStaticMarkup(<AdminTeamsPage />);
    const text = visibleText(html);

    expect(text).toContain("Equipos");
    expect(text).toContain("Listado de equipos. Seleccioná un equipo para ver su detalle.");
    // Design: voleytrack-admin-equipos.html — the `.table-wrap` columns are
    // `Equipo | Torneo | Jugadores | PG / PP`.
    expect(text).toContain("Equipo");
    expect(text).toContain("Torneo");
    expect(text).toContain("Jugadores");
    expect(text).toContain("PG / PP");

    for (const equipo of equiposPrueba) {
      expect(text).toContain(equipo.nombreClub);
    }
    // El plantel real manda en la columna de jugadores.
    expect(text).toContain(String(plantelRiver.length));
    // El récord real de River viene de la pizarra del finalizado (3-1): 1 / 0.
    expect(text).toContain("1 / 0");
  });

  it("exposes the Filtros toggle, the create link and a named row link to the detail", () => {
    const html = renderToStaticMarkup(<AdminTeamsPage />);
    const equipo = equiposPrueba[0];

    expect(html).toContain(">Filtros<");
    expect(html).toContain('aria-controls="teams-filter-panel"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(">Crear equipo<");
    expect(html).toContain('href="/admin/teams/create"');
    // Design: `.table-wrap tbody tr[onclick]` opens the team detail; an anchor is the same
    // destination with link semantics instead of a click handler on a row.
    expect(html).toContain(`href="/admin/teams/${equipo.id}"`);
  });

  it("keeps the filter panel in the DOM and omits the Torneo select because the MVP has no tournaments", () => {
    const html = renderToStaticMarkup(<AdminTeamsPage />);

    expect(html).toContain('id="teams-filter-panel"');
    expect(html).toContain("hidden");
    expect(html).toContain('id="team-name-filter"');
    expect(html).toContain("Buscar por nombre");
    expect(html).toContain('id="team-results-count"');
    expect(html).toContain("Limpiar filtros");
    // El torneo del diseño no tiene dimensión real en el MVP: el select no se
    // renderiza en lugar de ofrecer un control cuya única opción es el valor actual.
    expect(html).not.toContain('id="team-tournament-filter"');
    // La fila conserva la columna con la raya.
    expect(html).toContain(">Torneo</th>");
  });

  it("filters the rows by name, reports the count and restores them when cleared", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminTeamsPage />));

      const search = container.querySelector<HTMLInputElement>("#team-name-filter")!;
      expect(search).not.toBeNull();
      expect(container.querySelectorAll("tbody tr")).toHaveLength(equiposPrueba.length);

      act(() => setInputValue(search!, "no-such-team"));
      expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
      expect(container.querySelector("#team-results-count")?.textContent).toContain("0 equipos");
      expect(container.querySelector('[role="status"]')?.textContent).toContain("No se encontraron equipos");

      act(() => setInputValue(search!, equiposPrueba[0].nombreClub.split(" ")[0]));
      expect(container.querySelectorAll("tbody tr")).toHaveLength(1);
      expect(container.textContent).toContain(equiposPrueba[0].nombreClub);

      act(() =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Limpiar filtros")
          ?.click(),
      );
      expect(container.querySelectorAll("tbody tr")).toHaveLength(equiposPrueba.length);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("renders the loading and error states of the real catalog", () => {
    apiEquipos.useEquipos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(visibleText(renderToStaticMarkup(<AdminTeamsPage />))).toContain("Cargando contenido");

    apiEquipos.useEquipos.mockReturnValue({ data: undefined, isPending: false, error: new Error("falla del catálogo") });
    expect(visibleText(renderToStaticMarkup(<AdminTeamsPage />))).toContain("No pudimos mostrar esta información");
    expect(visibleText(renderToStaticMarkup(<AdminTeamsPage />))).toContain("falla del catálogo");
  });
});
