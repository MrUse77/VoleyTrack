/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom

import type { AnchorHTMLAttributes, ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOCA,
  partidoEnCurso,
  partidoFinalizado,
  partidoProximoFuturo2,
  partidoProximoHoy,
  partidosPrueba,
  UPCN,
} from "./datosPrueba";
import { MatchesPage } from "./MatchesPage";

let search: Record<string, string> = {};
const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) => {
    // `activeOptions` is the exactness option the app's own Link
    // (components/navigation/NavigationLink) always passes; a plain anchor has no such
    // attribute, so the option is consumed here instead of leaking into the markup.
    void _exactMarking;

    return <a {...props} href={to}>{children}</a>;
  },
  useLocation: () => ({ search }),
  useNavigate: () => navigate,
}));

// El listado viene de la capa de datos (GET del listado de partidos completo);
// las ventanas de la fila de píldoras se resuelven en el cliente.
const apiPartidos = vi.hoisted(() => ({ usePartidos: vi.fn<(...args: any[]) => any>() }));

vi.mock("../../api/partidos", () => apiPartidos);

function renderMatches(status?: string) {
  search = status ? { status } : {};
  return renderToStaticMarkup(<MatchesPage />);
}

describe("public matches", () => {
  let container: HTMLDivElement;
  let root: Root | undefined;

  beforeEach(() => {
    search = {};
    navigate.mockReset();
    apiPartidos.usePartidos.mockReturnValue({ data: partidosPrueba, isPending: false, error: null });
    container = document.createElement("div");
    document.body.appendChild(container);
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    if (root) {
      act(() => root?.unmount());
      root = undefined;
    }
    container.remove();
  });

  function renderInteractive(status?: string) {
    search = status ? { status } : {};
    act(() => {
      root = createRoot(container);
      root.render(<MatchesPage />);
    });
  }

  /**
   * La pantalla es la del diseño (frontend/design/html/voleytrack-partidos.html): page
   * head, fila de píldoras, panel de filtros y grilla de cards con los datos reales del
   * listado de partidos.
   */
  it("renders the design's page head, filter group and one card per listed match", () => {
    renderInteractive();

    expect(container.querySelector("h1")?.textContent).toBe("Partidos");
    expect(container.textContent).toContain("Filtros, estados y acceso a detalle en vivo.");
    expect(container.querySelector('[role="group"][aria-label="Filtrar partidos por estado"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="public-match-card"]')).toHaveLength(partidosPrueba.length);
    expect(container.querySelector('[data-testid="matches-grid"]')?.tagName.toLowerCase()).toBe("ul");
  });

  it("locks the design's responsive grid behind its own column counts and gap", () => {
    renderInteractive();

    const page = container.querySelector<HTMLElement>('[data-testid="matches-page-content"]');
    const grid = container.querySelector<HTMLElement>('[data-testid="matches-grid"]');

    expect(page?.className).toContain("max-w-[1104px]");
    expect(grid?.className).toContain("grid-cols-1");
    expect(grid?.className).toContain("min-[721px]:grid-cols-2");
    expect(grid?.className).toContain("min-[1201px]:grid-cols-3");
    expect(grid?.className).toContain("gap-4");
    expect(page?.innerHTML).not.toMatch(/\bxl:/);
  });

  it("keeps the filter group's pills as real buttons that publish their state", () => {
    renderInteractive("live");
    const group = container.querySelector<HTMLElement>('[aria-label="Filtrar partidos por estado"]');
    const pills = Array.from(group?.querySelectorAll<HTMLButtonElement>("button") ?? []);

    expect(pills.map((pill) => pill.textContent)).toEqual([
      "Todos",
      "En vivo",
      "Hoy",
      "Próximos",
      "Finalizados",
    ]);
    pills.forEach((pill) => expect(pill.getAttribute("aria-pressed")).toBeDefined());
    const active = pills.filter((pill) => pill.getAttribute("aria-pressed") === "true");
    expect(active).toHaveLength(1);
    expect(active[0]?.textContent).toBe("En vivo");
  });

  it("opens the design's panel from a keyboard-operable toggle that exposes its state", () => {
    renderInteractive();
    const toggle = container.querySelector<HTMLButtonElement>('[aria-controls="matches-filter-panel"]');
    const panel = container.querySelector<HTMLElement>("#matches-filter-panel");

    expect(toggle?.tagName.toLowerCase()).toBe("button");
    expect(toggle?.getAttribute("type")).toBe("button");
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(panel?.hasAttribute("hidden")).toBe(true);

    act(() => toggle?.click());

    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(panel?.hasAttribute("hidden")).toBe(false);

    act(() => toggle?.click());

    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(panel?.hasAttribute("hidden")).toBe(true);
  });

  it("labels the panel's remaining dimension and omits the ones the MVP does not carry", () => {
    renderInteractive();
    const teamSelect = container.querySelector<HTMLSelectElement>("#matches-team-filter");

    expect(container.querySelector('label[for="matches-team-filter"]')?.textContent).toBe("Equipo");
    expect(teamSelect?.tagName.toLowerCase()).toBe("select");
    // Torneos fuera del MVP: sin select de torneo, y el estado sigue siendo
    // solo la fila de píldoras.
    expect(container.querySelector("#matches-tournament-filter")).toBeNull();
    expect(container.querySelector("#matches-status-filter")).toBeNull();
  });

  it("filters the grid by the panel's team dimension and reports the new count", () => {
    renderInteractive();
    const expected = partidosPrueba.filter(
      (partido) => partido.equipoLocalId === BOCA || partido.equipoVisitanteId === BOCA,
    );

    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(partidosPrueba.length);

    const select = container.querySelector<HTMLSelectElement>("#matches-team-filter");
    act(() => {
      select!.value = BOCA;
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.querySelectorAll('[data-testid="public-match-card"]')).toHaveLength(expected.length);
    expect(container.querySelector('[data-testid="matches-results-count"]')?.textContent)
      .toBe(`${expected.length} partidos`);
  });

  it("returns the pill row and the panel to their defaults from Limpiar filtros", () => {
    renderInteractive("live");
    const select = container.querySelector<HTMLSelectElement>("#matches-team-filter");
    act(() => {
      select!.value = UPCN;
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const clear = Array.from(container.querySelectorAll<HTMLButtonElement>("button"))
      .find((button) => button.textContent === "Limpiar filtros");
    act(() => clear?.click());

    expect(select?.value).toBe("");
    expect(navigate).toHaveBeenCalledOnce();
    const navigation = navigate.mock.calls[0]?.[0] as {
      search: (current: Record<string, string>) => Record<string, string>;
    };
    expect(navigation.search({ status: "live" })).toEqual({ status: "all" });
  });

  it("closes the panel on Escape and returns focus to the toggle", () => {
    renderInteractive();
    const toggle = container.querySelector<HTMLButtonElement>('[aria-controls="matches-filter-panel"]');

    act(() => toggle?.click());
    const select = container.querySelector<HTMLSelectElement>("#matches-team-filter");
    act(() => select?.focus());
    act(() => {
      select?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);
  });

  it("keeps the all/default result set reachable through the design's Todos pill", () => {
    renderInteractive("live");
    const group = container.querySelector<HTMLElement>('[aria-label="Filtrar partidos por estado"]');
    const pills = Array.from(group?.querySelectorAll<HTMLButtonElement>("button") ?? []);

    act(() => pills[0]?.click());

    expect(navigate).toHaveBeenCalledOnce();
    const navigation = navigate.mock.calls[0]?.[0] as {
      search: (current: Record<string, string>) => Record<string, string>;
      to: string;
    };

    expect(navigation.to).toBe(".");
    expect(navigation.search({ status: "live" })).toEqual({ status: "all" });
  });

  it("carries teams, date, state word and a state pill on every card", () => {
    renderInteractive("live");
    const card = Array.from(container.querySelectorAll<HTMLAnchorElement>('[data-testid="public-match-card"]'))
      .find((element) => element.textContent?.includes(partidoEnCurso.equipoLocalNombre));

    expect(card?.textContent).toContain(partidoEnCurso.equipoLocalNombre);
    expect(card?.textContent).toContain(partidoEnCurso.equipoVisitanteNombre);
    const pill = card?.querySelector("[data-status]");
    expect(pill?.getAttribute("data-status")).toBe("envivo");
    expect(pill?.textContent).toBe("Estado: En vivo");
    expect(card?.textContent).toContain("Local");
    expect(card?.textContent).toContain("Visitante");
    // La fecha/hora aparece una sola vez en la tarjeta.
    expect(card?.textContent?.match(/\d{2}\/\d{2} · \d{2}:\d{2}/g)).toHaveLength(1);
  });

  it("renders the design's state pill vocabulary for every listed status", () => {
    renderInteractive();
    const pills = Array.from(container.querySelectorAll("[data-status]"))
      .map((pill) => pill.getAttribute("data-status"));

    expect(new Set(pills)).toEqual(new Set(["programado", "envivo", "finalizado"]));
    expect(pills).toHaveLength(partidosPrueba.length);
  });

  it("links every card to its own live detail", () => {
    const html = renderMatches();

    for (const partido of partidosPrueba) {
      expect(html).toContain(`href="/matches/${partido.id}/live"`);
    }
  });

  it("reports the design's result count for the active filter", () => {
    renderInteractive("upcoming");
    const proximos = partidosPrueba.filter(
      (partido) => partido.estado === "PROGRAMADO" && new Date(partido.fechaHora) > new Date(new Date().setHours(23, 59, 59, 999)),
    );
    expect(container.querySelector('[data-testid="matches-results-count"]')?.textContent)
      .toBe(`${proximos.length} partidos`);

    act(() => root?.unmount());
    root = undefined;
    renderInteractive("finished");
    expect(container.querySelector('[data-testid="matches-results-count"]')?.textContent)
      .toBe("1 partido");
  });

  it("shows the design's honest no-score em dash instead of a 0-0", () => {
    const html = renderMatches("upcoming");

    expect(html).toContain("—");
    expect(html).not.toContain("0 - 0");
    expect(html).not.toContain(">0:0<");
  });

  it.each([
    ["live", partidoEnCurso],
    ["today", partidoProximoHoy],
    ["upcoming", partidoProximoFuturo2],
    ["finished", partidoFinalizado],
  ] as const)("initializes the %s deep link with its own card and route", (status, partido) => {
    const html = renderMatches(status);

    expect(html).toContain(partido.equipoLocalNombre);
    expect(html).toContain(partido.equipoVisitanteNombre);
    expect(html).toContain(`href="/matches/${partido.id}/live"`);
  });

  it("renders loading and error states from the data layer", () => {
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(renderMatches()).toContain("Cargando contenido");

    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: false, error: new Error("El listado falló") });
    expect(renderMatches()).toContain("El listado falló");
  });

  it("renders the empty state when a filter matches nothing", () => {
    apiPartidos.usePartidos.mockReturnValue({ data: [], isPending: false, error: null });
    const html = renderMatches();

    expect(html).toContain("No hay partidos que coincidan");
    expect(html).not.toContain('data-testid="matches-grid"');
  });

  it("renders the explicit empty state override without match content", () => {
    search = { state: "empty" };
    const html = renderToStaticMarkup(<MatchesPage />);

    expect(html).toContain("No hay resultados");
    expect(html).not.toContain('data-testid="matches-grid"');
  });
});
