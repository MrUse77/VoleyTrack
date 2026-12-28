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
  partidoEnCurso,
  partidoFinalizado,
  partidosPrueba,
  partidoProximoHoy,
} from "../public/datosPrueba";
import { AdminMatchesPage } from "./AdminMatchesPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => ({ search: {} }),
}));

// El listado real de partidos y el catálogo real de equipos para el filtro.
const apiPartidos = vi.hoisted(() => ({
  usePartidos: vi.fn<(...args: any[]) => any>(),
}));
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/partidos", () => apiPartidos);
vi.mock("../../api/equipos", () => apiEquipos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

function sembrarDatos() {
  apiPartidos.usePartidos.mockReturnValue(ok(partidosPrueba));
  apiEquipos.useEquipos.mockReturnValue(ok(equiposPrueba));
}

function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

describe("AdminMatchesPage", () => {
  beforeEach(() => {
    sembrarDatos();
  });

  it("renders the design's match cards with the real schedule and state pill", () => {
    const html = renderToStaticMarkup(<AdminMatchesPage />);
    const text = visibleText(html);

    expect(text).toContain("Partidos");
    expect(text).toContain("Consulta la programación y gestiona los partidos creados.");
    expect(text).toContain(`${partidoEnCurso.equipoLocalNombre} vs ${partidoEnCurso.equipoVisitanteNombre}`);
    // La fecha del diseño: "15/03 · 20:30" sobre la ISO real.
    expect(text).toMatch(/\d{2}\/\d{2} · \d{2}:\d{2}/);
    // El estado en palabras y en píldora, sin depender del color.
    expect(text).toContain("En curso");
    expect(html).toContain('data-status="envivo"');
    // El rótulo de origen del prototipo describía sus filas de muestra: sin
    // datos reales no tiene equivalente y no se renderiza.
    expect(text).not.toContain("Datos de referencia");
  });

  it("exposes the create route and the design's filter toggle with the real dimensions", () => {
    const html = renderToStaticMarkup(<AdminMatchesPage />);

    expect(html).toContain("Crear partido");
    expect(html).toContain('href="/admin/matches/create"');
    expect(html).toContain('aria-controls="matches-filter-panel"');
    expect(html).toContain('aria-expanded="false"');
    // Attribute order is React's, not the source's, so both orderings are accepted.
    expect(html).toMatch(/(?=[^>]*hidden)(?=[^>]*id="matches-filter-panel")<div[^>]*>/);
    expect(html).toContain("Todos los equipos");
    expect(html).toContain("Todos los estados");
    expect(html).toContain("Limpiar filtros");
    // El filtro de torneo no tiene dimensión real en el MVP.
    expect(html).not.toContain("Todos los torneos");
  });

  it("filters the list and swaps it for the design's empty state when nothing matches", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminMatchesPage />));

      expect(container.querySelectorAll("li article")).toHaveLength(partidosPrueba.length);
      expect(container.textContent).toContain(`${partidosPrueba.length} partidos`);

      const filtroEquipo = container.querySelector<HTMLSelectElement>("#filter-team")!;
      act(() => {
        filtroEquipo.value = RIVER;
        filtroEquipo.dispatchEvent(new Event("change", { bubbles: true }));
      });
      const deRiver = partidosPrueba.filter(
        (partido) => partido.equipoLocalId === RIVER || partido.equipoVisitanteId === RIVER,
      ).length;
      expect(container.querySelectorAll("li article")).toHaveLength(deRiver);

      const filtroEstado = container.querySelector<HTMLSelectElement>("#filter-status")!;
      act(() => {
        filtroEstado.value = "FINALIZADO";
        filtroEstado.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(container.querySelectorAll("li article")).toHaveLength(1);
      expect(container.textContent).toContain(partidoFinalizado.equipoLocalNombre);

      act(() => {
        filtroEstado.value = "EN_CURSO";
        filtroEstado.dispatchEvent(new Event("change", { bubbles: true }));
      });
      // Sin cruce River × en curso: el estado vacío del diseño.
      act(() => {
        filtroEquipo.value = BOCA;
        filtroEquipo.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(container.querySelectorAll("li article")).toHaveLength(1);
      expect(container.textContent).toContain(partidoProximoHoy.equipoLocalNombre);

      act(() =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Limpiar filtros")
          ?.click(),
      );
      expect(container.querySelectorAll("li article")).toHaveLength(partidosPrueba.length);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("reveals the filter panel through its toggle's expanded state", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminMatchesPage />));

      const toggle = container.querySelector<HTMLButtonElement>('[aria-controls="matches-filter-panel"]')!;
      const panel = container.querySelector<HTMLElement>("#matches-filter-panel")!;

      expect(panel.hasAttribute("hidden")).toBe(true);
      act(() => toggle.click());
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(panel.hasAttribute("hidden")).toBe(false);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("renders the loading and error states of the real list", () => {
    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(visibleText(renderToStaticMarkup(<AdminMatchesPage />))).toContain("Cargando contenido");

    apiPartidos.usePartidos.mockReturnValue({ data: undefined, isPending: false, error: new Error("falla del listado") });
    expect(visibleText(renderToStaticMarkup(<AdminMatchesPage />))).toContain("No pudimos mostrar esta información");
    expect(visibleText(renderToStaticMarkup(<AdminMatchesPage />))).toContain("falla del listado");
  });
});
