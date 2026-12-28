/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { partidoEnCurso, pizarraEnCurso, plantelBoca, plantelRiver, RIVER, BOCA } from "./datosPrueba";
import { LiveNowPage } from "./LiveNowPage";

let search: Record<string, unknown> = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string }) => {
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search }),
}));

const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
  usePartido: vi.fn<(...args: any[]) => any>(),
}));
const apiPizarra = vi.hoisted(() => ({ usePizarraEnVivo: vi.fn<(...args: any[]) => any>() }));
const apiEquipos = vi.hoisted(() => ({
  usePlantel: vi.fn<(...args: any[]) => any>(),
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
}));

vi.mock("../../api/partidos", () => apiPartidos);
vi.mock("../../api/pizarra", () => apiPizarra);
vi.mock("../../api/equipos", () => apiEquipos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

function preparar({ enCurso = [partidoEnCurso], pizarra = pizarraEnCurso, estadoConexion = "en_vivo" } = {}) {
  apiPartidos.usePartidos.mockReturnValue(ok(enCurso));
  apiPartidos.usePartido.mockReturnValue({ data: undefined, isPending: false, error: null });
  apiPizarra.usePizarraEnVivo.mockReturnValue({ pizarra, estadoConexion, ultimoEvento: null });
  apiEquipos.usePlantel.mockImplementation((id: string) => ok(id === RIVER ? plantelRiver : id === BOCA ? plantelBoca : []));
}

beforeEach(() => {
  search = {};
  preparar();
});

describe("public live now", () => {
  it("renders the live presentation inside the public shell for the match in course", () => {
    const html = renderToStaticMarkup(<LiveNowPage />);

    expect(html).toContain('data-testid="live-now-content"');
    expect(html).toContain("En vivo — River Plate vs Boca Juniors");
    expect(html).toContain('data-testid="live-match-scoreboard"');
    expect(html).toContain('data-testid="set-history-card"');
    expect(html).toContain('data-testid="live-events"');
    expect(html).toContain('data-testid="match-metadata"');
    expect(html).toContain('href="/matches"');
  });

  it("stays silent about the connection while it is live", () => {
    const html = renderToStaticMarkup(<LiveNowPage />);

    expect(html).not.toContain('data-testid="live-connection-state"');
  });

  it("shows the non-blocking connection warning while reconnecting", () => {
    preparar({ estadoConexion: "reconectando" });
    const html = renderToStaticMarkup(<LiveNowPage />);

    expect(html).toContain('data-testid="live-connection-state"');
    expect(html).toContain("reintentando");
  });

  it("renders the empty state when nothing is in course", () => {
    preparar({ enCurso: [] });
    const html = renderToStaticMarkup(<LiveNowPage />);

    expect(html).toContain("Sin partidos en vivo");
    expect(html).not.toContain('data-testid="live-match-scoreboard"');
  });

  it("shows loading state while connecting WebSocket for a live match", () => {
    preparar({ pizarra: null as any, estadoConexion: "conectando" });
    const html = renderToStaticMarkup(<LiveNowPage />);

    expect(html).toContain("Cargando contenido");
    expect(html).not.toContain("Sin partidos en vivo");
  });

  it("renders loading and error states from the data layer", () => {
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(renderToStaticMarkup(<LiveNowPage />)).toContain("Cargando contenido");

    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: false, error: new Error("El listado falló") });
    expect(renderToStaticMarkup(<LiveNowPage />)).toContain("El listado falló");
  });
});
