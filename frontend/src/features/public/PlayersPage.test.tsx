/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  equiposPrueba,
  jugadoresPrueba,
  LUCIA,
  MARTINA,
  plantelBoca,
  plantelRiver,
  RIVER,
} from "./datosPrueba";
import { PlayersPage } from "./PlayersPage";

let search: Record<string, unknown> = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string }) => {
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search }),
  useNavigate: () => () => {},
}));

// Datos reales: jugadores, equipos y membresías (dorsal y posición por equipo).
const apiJugadores = vi.hoisted(() => ({ useJugadores: vi.fn<(...args: any[]) => any>() }));
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
  usePlanteles: vi.fn<(...args: any[]) => any>(),
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
}));

vi.mock("../../api/jugadores", () => apiJugadores);
vi.mock("../../api/equipos", () => apiEquipos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

function renderPlayers(next: Record<string, unknown> = {}) {
  search = next;
  return renderToStaticMarkup(<PlayersPage />);
}

function preparar({ jugadores = jugadoresPrueba, equipos = equiposPrueba } = {}) {
  apiJugadores.useJugadores.mockReturnValue(ok(jugadores));
  apiEquipos.useEquipos.mockReturnValue(ok(equipos));
  apiEquipos.usePlanteles.mockImplementation((ids: string[]) =>
    ids.map((id) => ok(id === RIVER ? plantelRiver : id === equiposPrueba[1].id ? plantelBoca : [])),
  );
}

beforeEach(() => {
  search = {};
  preparar();
});

describe("public players list", () => {
  it("renders the design's table with column-header semantics and linked player cells", () => {
    const html = renderPlayers();

    expect(html).toContain('data-testid="players-page-content"');
    expect(html).toContain("<table");
    expect(html.match(/scope="col"/g)).toHaveLength(6);
    for (const heading of ["Jugador", "Equipo", "Posición", "Altura", "Pts", "Ficha"]) {
      expect(html).toContain(heading);
    }

    // Identidad real + membresía real; jugadores sin membresía no se listan.
    expect(html).toContain("Lucía Álvarez #7");
    expect(html).toContain("River Plate");
    expect(html).toContain("Armador");
    expect(html).not.toContain(">ARMADOR<");
    expect(html).toContain("Martina Fernández #10");
    expect(html).toContain(`href="/players/${LUCIA}"`);
    expect(html).toContain(`href="/players/${MARTINA}"`);
    expect(html).toContain(`href="/teams/${RIVER}"`);
    // Altura y puntos agregados sin fuente: la raya del diseño.
    expect(html).toContain(">—</td>");
  });

  it("reports the filtered result count with the design's own footer copy", () => {
    expect(renderPlayers()).toMatch(
      /data-testid="players-results-count"><strong[^>]*>2<\/strong> jugadores/,
    );
    expect(renderPlayers({ posicion: "ARMADOR" })).toMatch(
      /data-testid="players-results-count"><strong[^>]*>1<\/strong> jugador</,
    );
  });

  it("filters by the enumerable equipo and posición dimensions", () => {
    const html = renderPlayers({ equipo: "Boca Juniors" });

    expect(html).toContain("Martina Fernández");
    expect(html).not.toContain("Lucía Álvarez");
  });

  it("renders the design's empty state when a filter matches no player", () => {
    const html = renderPlayers({ posicion: "LIBERO" });

    expect(html).toContain("No hay jugadores que coincidan");
    expect(html).toContain("Prueba a reducir los filtros o límpialos para ver todos los jugadores.");
    expect(html).not.toContain("<table");
  });

  it("renders loading and error states from the data layer", () => {
    apiJugadores.useJugadores.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(renderPlayers()).toContain("Cargando contenido");

    apiJugadores.useJugadores.mockReturnValue({ data: undefined, isPending: false, error: new Error("El catálogo falló") });
    expect(renderPlayers()).toContain("El catálogo falló");
  });
});
