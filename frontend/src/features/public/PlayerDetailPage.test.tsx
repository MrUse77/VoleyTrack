/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  equiposPrueba,
  jugadoresPrueba,
  LUCIA,
  MARTINA,
  plantelBoca,
  plantelRiver,
  RIVER,
} from "./datosPrueba";
import { PlayerDetailPage } from "./PlayerDetailPage";

let playerId = LUCIA;

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string }) => {
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search: {} }),
  useParams: () => ({ id: playerId }),
}));

import type { ReactNode } from "react";

// Datos reales: ficha del jugador y sus membresías reales por equipo.
const apiJugadores = vi.hoisted(() => ({
  useJugador: vi.fn<(...args: any[]) => any>(),
}));
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
  usePlanteles: vi.fn<(...args: any[]) => any>(),
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
}));

vi.mock("../../api/jugadores", () => apiJugadores);
vi.mock("../../api/equipos", () => apiEquipos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

function preparar({ jugadorError = null as unknown, jugador = jugadoresPrueba[0] } = {}) {
  apiJugadores.useJugador.mockReturnValue(
    jugadorError ? { data: undefined, isPending: false, error: jugadorError } : ok(jugador),
  );
  apiEquipos.useEquipos.mockReturnValue(ok(equiposPrueba));
  apiEquipos.usePlanteles.mockImplementation((ids: string[]) =>
    ids.map((id) => ok(id === RIVER ? plantelRiver : id === equiposPrueba[1].id ? plantelBoca : [])),
  );
}

beforeEach(() => {
  playerId = LUCIA;
  preparar();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("public player detail", () => {
  it("renders the canonical hero with the real identity, dorsal and memberships", () => {
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html).toContain('data-testid="player-hero"');
    expect(html).toContain('id="player-name"');
    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain("Armador");
    expect(html).not.toContain("ARMADOR");
    expect(html).toContain(`href="/teams/${RIVER}"`);
    expect(html).toContain("River Plate");
    // Edad derivada de la fecha de nacimiento real (1999 → mayor de edad).
    expect(html).toContain("años");
    // El dorsal del héroe y la marca de agua vienen de la membresía real.
    expect(html).toContain(">7</");
  });

  it("lists every real membership with its own dorsal and position", () => {
    // Martina juega en River y en Boca: la ficha lista las dos membresías.
    playerId = MARTINA;
    preparar({ jugador: jugadoresPrueba[1] });
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html.match(/data-testid="player-membership"/g)).toHaveLength(2);
    expect(html).toContain("#10</span>");
    expect(html).toContain("#3</span>");
    expect(html).toContain("Central");
    expect(html).not.toContain("CENTRAL");
    expect(html).toContain("bg-vt-success");
  });

  it("declares the aggregated statistics as not published instead of inventing them", () => {
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html).toContain('data-testid="player-stats-unavailable"');
    expect(html).toContain("Sin estadísticas por ahora");
    expect(html).not.toContain('data-testid="player-kpi"');
    expect(html).not.toContain('data-testid="player-stat-breakdown-card-body"');
  });

  it("handles an unknown player with the data layer's message", () => {
    preparar({ jugadorError: new Error("No se encontró el jugador solicitado") });
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html).toContain('data-testid="player-not-found"');
    expect(html).toContain("No se encontró el jugador solicitado");
    expect(html).toContain('href="/players"');
  });

  it("handles a player without memberships as an identity-only profile", () => {
    apiEquipos.usePlanteles.mockImplementation((ids: string[]) => ids.map(() => ok([])));
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain('data-testid="player-stats-unavailable"');
    expect(html).not.toContain('data-testid="player-membership"');
    expect(html).not.toContain(" | ");
  });

  it("computes birthday age in local time without UTC off-by-one shift", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 15, 0, 30, 0));
    preparar({ jugador: { ...jugadoresPrueba[0], fechaNacimiento: "2000-05-15" } });
    const html = renderToStaticMarkup(<PlayerDetailPage />);

    expect(html).toContain("26 años");
  });

  it("renders the loading state while the data layer resolves", () => {
    apiJugadores.useJugador.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiEquipos.useEquipos.mockReturnValue({ data: undefined, isPending: true, error: null });

    expect(renderToStaticMarkup(<PlayerDetailPage />)).toContain("Cargando contenido");
  });
});
