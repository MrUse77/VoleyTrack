/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Sidebar, type SidebarNavigationGroup } from "../../components/navigation/Sidebar";
import {
  partidoEnCurso,
  partidoProximoFuturo,
  partidoProximoFuturo2,
  partidoProximoHoy,
} from "./datosPrueba";
import { DashboardPage } from "./DashboardPage";

let search: Record<string, string> = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exact,
    children,
    className,
    search,
    to,
    ...props
  }: {
    activeOptions?: unknown;
    children: ReactNode;
    className?: string;
    search?: Record<string, string>;
    to: string;
    "aria-current"?: "page" | "location" | boolean;
  }) => {
    void _exact;
    return (
      <a {...props} className={className} href={search ? `${to}?${new URLSearchParams(search)}` : to}>
        {children}
      </a>
    );
  },
  useLocation: () => ({ search }),
}));

// Los datos provienen de la capa de datos: el listado por estado, la pizarra
// del destacado y los datos de inicio para el "al mejor de N".
const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
  usePizarra: vi.fn<(...args: any[]) => any>(),
  useInicioPartido: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/partidos", () => apiPartidos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

const publicNavigation: SidebarNavigationGroup[] = [
  {
    items: [
      { href: "/", icon: "01", label: "Dashboard" },
      { href: "/matches", icon: "02", label: "Partidos" },
      { href: "/tournaments", icon: "03", label: "Torneos" },
    ],
  },
];

function preparar({
  enCurso = [partidoEnCurso],
  programados = [partidoProximoHoy, partidoProximoFuturo, partidoProximoFuturo2],
  conInicio = true,
} = {}) {
  apiPartidos.usePartidos.mockImplementation((filtros: { estado?: string } = {}) =>
    filtros.estado === "EN_CURSO" ? ok(enCurso) : ok(programados));
  apiPartidos.usePizarra.mockReturnValue(ok({
    setsLocal: 2,
    setsVisitante: 1,
    setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
  }));
  apiPartidos.useInicioPartido.mockReturnValue(ok(conInicio ? { cantSets: 5, setsParaGanar: 3 } : undefined));
}

beforeEach(() => {
  search = {};
  preparar();
});

describe("public dashboard", () => {
  it("renders the design's page head and none of the copy the design does not have", () => {
    const html = renderToStaticMarkup(<DashboardPage />);

    // Design source: frontend/design/html/voleytrack-dashboard.html:44-46 —
    // `<h1>Dashboard espectador</h1>` plus one description line.
    expect(html).toContain("Dashboard espectador");
    expect(html).toContain("Vista pública principal — partido en vivo y próximos encuentros.");
    expect(html).toMatch(/<h1 class="[^"]*text-\[28px\][^"]*font-black[^"]*leading-none[^"]*tracking-\[-0\.02em\][^"]*">Dashboard espectador<\/h1>/);

    // Copy without a design counterpart stays out.
    expect(html).not.toContain("Dashboard público");
    expect(html).not.toContain("PUNTOS REGISTRADOS");
    expect(html).not.toContain("Partidos en vivo");
    expect(html).not.toContain("Última acción");
    expect(html).not.toContain('data-testid="dashboard-metric-card"');
    expect(html).not.toContain('data-testid="dashboard-live-compact"');
  });

  it("splits the live grid 1.6fr by 0.9fr with the structural Card form", () => {
    const html = renderToStaticMarkup(<DashboardPage />);
    const gridClass = html.match(/class="([^"]*)" data-testid="dashboard-live-grid"/)?.[1];

    // Design source: frontend/design/html/voleytrack.css:79
    //   .live-grid{display:grid;grid-template-columns:1.6fr .9fr;gap:16px;margin-bottom:16px}
    expect(gridClass).toContain("grid-cols-1");
    expect(gridClass).toContain("min-[1100px]:grid-cols-[1.6fr_0.9fr]");
    expect(gridClass).toContain("gap-4");
    expect(gridClass).toContain("mb-4");

    expect(html).not.toMatch(/\bp-6\b/);
    expect(html.match(/data-testid="dashboard-live-featured"/g)).toHaveLength(1);
    expect(html.match(/data-testid="dashboard-highlights"/g)).toHaveLength(1);
    expect(html.match(/data-testid="dashboard-upcoming"/g)).toHaveLength(1);
  });

  it("renders the design's featured live match from the real projections", () => {
    const html = renderToStaticMarkup(<DashboardPage />);

    // Design source: frontend/design/html/voleytrack-dashboard.html:50-63. Estructura del
    // diseño, valores de las proyecciones reales (píldora del set, marcador del set en
    // juego, sets ganados y el "al mejor de" de los datos de inicio).
    expect(html).toContain("EN VIVO · SET 3");
    expect(html).toContain("SET 3 · A 25 PUNTOS");
    expect(html).toContain("River Plate");
    expect(html).toContain("Boca Juniors");
    expect(html).toContain(">R</span>");
    expect(html).toContain(">B</span>");
    expect(html).toContain("Local · 2 sets");
    expect(html).toContain("Visitante · 1 set");
    expect(html).toContain("al mejor de 5");
    expect(html).toContain("2 <small");
    expect(html).toContain("</small> 1");
    expect(html).toContain('21 <span class="text-vt-muted">—</span> 18');
    expect(html).toContain('style="width:60%"');
    expect(html).toContain("Ver partido en vivo →");
    expect(html).toContain(`href="/matches/${partidoEnCurso.id}/live"`);

    // Design source: voleytrack-dashboard.css:16-19 — the score is `.score`, mono at
    // 36px/800, which is the `Num` treatment plus the design's size.
    expect(html).toMatch(/class="font-mono tabular-nums text-right text-\[36px\] font-extrabold tracking-\[-0\.02em\]"/);
    expect(html).toContain("bg-vt-danger");
  });

  it("renders the design's highlight rail with its dashed link to the matches list", () => {
    const html = renderToStaticMarkup(<DashboardPage />);

    // Design source: frontend/design/html/voleytrack-dashboard.html:64-67 — a `.card` whose
    // `.card-h` reads "Próximos destacados" with a mono "HOY" eyebrow, two highlighted
    // fixtures, then a full-width dashed ghost button to the matches list.
    expect(html).toContain("Próximos destacados");
    expect(html).toContain("<small>HOY</small>");
    expect(html.match(/data-testid="dashboard-highlight"/g)).toHaveLength(2);
    expect(html).toContain("River Plate vs Ciudad Voley");
    expect(html).toContain("UPCN San Juan vs Bolívar");
    expect(html).toContain("border-dashed");
    expect(html).toContain(">Ver todos los partidos →</a>");
    expect(html).toContain('href="/matches"');
  });

  it("renders the upcoming matches as a list with the design's state pills", () => {
    const html = renderToStaticMarkup(<DashboardPage />);

    expect(html).toContain("<ul>");
    expect(html.match(/data-testid="dashboard-upcoming-row"/g)).toHaveLength(3);
    expect(html).toContain("Próximos partidos");
    expect(html).toContain(">Ver todos</a>");

    const rowClass = html.match(/<li class="([^"]*)"/)?.[1];
    expect(rowClass).toContain("grid-cols-[140px_1fr_100px]");
    expect(rowClass).toContain("border-vt-border-2");
    expect(rowClass).toContain("px-5 py-3.5");

    expect(html).toContain("UPCN San Juan vs Bolívar");
    expect(html).toContain("Boca Juniors vs Monteros");
    expect(html).toContain(`href="/matches/${partidoProximoFuturo.id}/live"`);
    expect(html).toContain(`href="/matches/${partidoProximoFuturo2.id}/live"`);
    expect(html).toContain(`href="/matches/${partidoProximoHoy.id}/live"`);

    // Design source: frontend/design/html/voleytrack.css:84-87 — the design's pill set is
    // programado / en vivo / finalizado.
    expect(html.match(/data-status="programado"/g)).toHaveLength(3);

    expect(html).toContain("h-8");
    expect(html).toContain("text-[12px]");
  });

  it("renders the explicit no-live state when nothing is in course", () => {
    preparar({ enCurso: [] });
    const html = renderToStaticMarkup(<DashboardPage />);

    expect(html).toContain("No hay partidos en vivo");
    expect(html).not.toContain("Ver partido en vivo →");
  });

  it("renders the loading and error states from the data layer", () => {
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(renderToStaticMarkup(<DashboardPage />)).toContain("Cargando contenido");

    apiPartidos.usePartidos.mockReturnValue({
      data: undefined,
      isPending: false,
      error: new Error("El listado falló"),
    });
    const html = renderToStaticMarkup(<DashboardPage />);
    expect(html).toContain("No pudimos mostrar esta información");
    expect(html).toContain("El listado falló");
    expect(html).not.toContain("Próximos partidos");
  });

  it("keeps Dashboard active in the public sidebar at the root route", () => {
    const html = renderToStaticMarkup(
      <Sidebar currentPath="/" navigation={publicNavigation} roleLabel="Público" />,
    );

    expect(html).toMatch(/aria-current="page"[^>]*href="\/"/);
  });
});
