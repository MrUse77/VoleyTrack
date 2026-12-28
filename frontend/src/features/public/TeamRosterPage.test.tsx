/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { equiposPrueba, plantelRiver, RIVER } from "./datosPrueba";
import { TeamRosterPage } from "./TeamRosterPage";

let teamId = RIVER;

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string; "aria-current"?: "page" }) => {
    // `activeOptions` is the exactness option the app's own Link
    // (components/navigation/NavigationLink) always passes; a plain anchor has no such
    // attribute, so the option is consumed here instead of leaking into the markup.
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search: {} }),
  useParams: () => ({ id: teamId }),
}));

// Datos reales: identidad del equipo y plantel desde la capa de datos.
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

function preparar({ plantel = plantelRiver, equipoError = null as unknown } = {}) {
  apiEquipos.useEquipo.mockReturnValue(
    equipoError ? { data: undefined, isPending: false, error: equipoError } : ok(equiposPrueba[0]),
  );
  apiEquipos.usePlantel.mockReturnValue(ok(plantel));
  apiPartidos.usePartidos.mockReturnValue(ok([]));
  apiPartidos.usePizarras.mockReturnValue([]);
}

beforeEach(() => {
  teamId = RIVER;
  preparar();
});

describe("public team roster", () => {
  it("keeps the shared identity and Plantel route semantics", () => {
    const html = renderToStaticMarkup(<TeamRosterPage />);

    expect(html).toContain('data-testid="team-hero"');
    expect(html).toContain('data-testid="team-hero-metrics"');
    expect(html).toContain('data-testid="team-tabs"');
    expect(html).toContain("min-[1416px]:-mt-1");
    expect(html).toContain("min-[1416px]:h-[150px]");
    expect(html).toContain("min-[1416px]:grid-cols-[repeat(3,116px)]");
    expect(html).toContain("min-[1416px]:gap-6");
    expect(html).toContain("px-3 py-2");
    expect(html).toContain("gap-3");
    expect(html).toContain("River Plate");
    expect(html).toContain("RP");
    // Sin agregados de torneo, la píldora es la identidad genérica y las
    // métricas del héroe muestran la raya.
    expect(html).toContain("EQUIPO");
    expect(html.match(/>—<\/dd>/g)).toHaveLength(3);
    expect(html).toContain("Entrenador: M. Méndez");
    for (const suffix of ["", "/roster", "/matches", "/stats"]) {
      expect(html).toContain(`href="/teams/${RIVER}${suffix}"`);
    }
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`href="/teams/${RIVER}/roster" aria-current="page"`);
    expect(html).toContain("Plantel (2)");
  });

  it("renders the canonical roster as an accessible linked table with real memberships", () => {
    const html = renderToStaticMarkup(<TeamRosterPage />);

    expect(html).toContain("Plantel Completo");
    expect(html).toContain("text-lg font-bold leading-6 text-vt-accent");
    expect(html).toContain('data-testid="team-roster-panel"');
    expect(html).toContain("min-[1416px]:h-[520px]");
    expect(html).toContain('data-testid="team-roster-table"');
    expect(html).toContain('data-testid="team-roster-columns"');
    expect(html).toContain("table-fixed");
    expect(html).toContain("min-[1416px]:min-w-[1104px]");
    expect(html).toContain("<table");
    for (const heading of ["JUGADOR", "POSICIÓN", "#", "PUNTOS", "ATAQUES", "BLOQUEOS", "SAQUES"]) {
      expect(html).toContain(heading);
    }

    // El plantel real: nombre completo, posición y dorsal de la membresía;
    // las cuatro columnas de estadísticas agregadas quedan en "—".
    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain("ARMADOR");
    expect(html).toContain(">7</td>");
    expect(html).toContain("Martina Fernández");
    expect(html).toContain("PUNTA_RECEPTOR");
    expect(html).toContain(">10</td>");
    for (const jugadorId of [plantelRiver[0].id, plantelRiver[1].id]) {
      expect(html).toContain(`data-player-id="${jugadorId}"`);
      expect(html).toContain(`href="/players/${jugadorId}"`);
    }
    expect(html.match(/>—<\/td>/g)).toHaveLength(8);
  });

  it("renders an honest empty roster for a team without players", () => {
    preparar({ plantel: [] });
    const html = renderToStaticMarkup(<TeamRosterPage />);

    expect(html).toContain("No hay jugadores registrados para este equipo.");
    expect(html).toContain("Plantel (0)");
  });

  it("renders the unknown-team fallback with the data layer's message", () => {
    preparar({ equipoError: new Error("No se encontró el equipo solicitado") });
    const html = renderToStaticMarkup(<TeamRosterPage />);

    expect(html).toContain('data-testid="team-not-found"');
    expect(html).toContain("No se encontró el equipo solicitado");
    expect(html).toContain('href="/teams"');
  });

  it("renders the loading state while the data layer resolves", () => {
    apiEquipos.useEquipo.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiEquipos.usePlantel.mockReturnValue({ data: undefined, isPending: true, error: null });
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });

    const html = renderToStaticMarkup(<TeamRosterPage />);

    expect(html).toContain("Cargando contenido");
  });
});
