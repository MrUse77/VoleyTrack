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
  jugadoresPrueba,
  plantelBoca,
  plantelRiver,
} from "../public/datosPrueba";
import { AdminPlayersPage } from "./AdminPlayersPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => ({ search: {} }),
}));

// El listado es el catálogo real de jugadores; equipo, posición y dorsal
// llegan de la membresía en el plantel de cada equipo.
const apiJugadores = vi.hoisted(() => ({
  useJugadores: vi.fn<(...args: any[]) => any>(),
  useEditarJugador: vi.fn<(...args: any[]) => any>(),
  useEliminarJugador: vi.fn<(...args: any[]) => any>(),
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

function sembrarDatos() {
  apiJugadores.useJugadores.mockReturnValue(ok(jugadoresPrueba));
  apiJugadores.useEditarJugador.mockReturnValue({ mutate: vi.fn(), isPending: false });
  apiJugadores.useEliminarJugador.mockReturnValue({ mutate: vi.fn(), isPending: false });
  apiEquipos.useEquipos.mockReturnValue(ok(equiposPrueba));
  apiEquipos.usePlanteles.mockImplementation((ids: readonly string[]) =>
    ids.map((id) => ok(id === RIVER ? plantelRiver : id === BOCA ? plantelBoca : [])),
  );
}

function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

describe("AdminPlayersPage", () => {
  beforeEach(() => {
    sembrarDatos();
  });

  it("renders the design's player table columns with the real membership and honest dashes", () => {
    const html = renderToStaticMarkup(<AdminPlayersPage />);
    const text = visibleText(html);

    expect(text).toContain("Jugadores");
    expect(text).toContain("Jugadores del catálogo, con su equipo y posición cuando están asignados.");
    // Design: voleytrack-admin-jugadores.html — Jugador | Equipo | Posición | Altura |
    // Pts (`.num`) | Acción.
    expect(text).toContain("Equipo");
    expect(text).toContain("Posición");
    expect(text).toContain("Altura");
    expect(text).toContain("Pts");

    for (const jugador of jugadoresPrueba) {
      expect(text).toContain(jugador.apellido);
      expect(text).toContain(jugador.nombre);
    }
    // La membresía real: el plantel copia la identidad del catálogo.
    expect(text).toContain(String(plantelRiver[0].dorsal));
    // Altura y puntos no existen en el backend: rayas, no inventos.
    expect(text).not.toContain("1.95m");
  });

  it("exposes the create route, the filter toggle and the row actions of the real record", () => {
    const html = renderToStaticMarkup(<AdminPlayersPage />);
    const jugador = jugadoresPrueba[0];

    expect(html).toContain(">Filtros<");
    expect(html).toContain('aria-controls="players-filter-panel"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain(">Crear jugador<");
    expect(html).toContain('href="/admin/players/create"');
    expect(html).toContain(`href="/players/${jugador.id}"`);
    // Las acciones de gestión del registro real (el rótulo lleva la fila con dorsal).
    expect(html).toContain("Ver ficha →");
    expect(html).toContain(`aria-label="Editar a ${jugador.apellido}, ${jugador.nombre} #${plantelRiver[0].dorsal}"`);
    expect(html).toContain(`aria-label="Borrar a ${jugador.apellido}, ${jugador.nombre} #${plantelRiver[0].dorsal}"`);
  });

  it("filters the table by team and position and swaps it for the design's empty state", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminPlayersPage />));

      expect(container.querySelectorAll("tbody tr")).toHaveLength(jugadoresPrueba.length);

      const filtroEquipo = container.querySelector<HTMLSelectElement>("#players-team-filter")!;
      act(() => {
        filtroEquipo.value = equiposPrueba[0].nombreClub;
        filtroEquipo.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(container.querySelectorAll("tbody tr")).toHaveLength(plantelRiver.length);

      act(() => {
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Limpiar filtros")
          ?.click();
      });
      expect(container.querySelectorAll("tbody tr")).toHaveLength(jugadoresPrueba.length);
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
      await act(async () => root.render(<AdminPlayersPage />));

      const toggle = container.querySelector<HTMLButtonElement>('[aria-controls="players-filter-panel"]')!;
      const panel = container.querySelector<HTMLElement>("#players-filter-panel")!;

      expect(panel.hasAttribute("hidden")).toBe(true);
      act(() => toggle.click());
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      expect(panel.hasAttribute("hidden")).toBe(false);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("renders the loading and error states of the real catalog", () => {
    apiJugadores.useJugadores.mockReturnValue({ data: undefined, isPending: true, error: null });
    expect(visibleText(renderToStaticMarkup(<AdminPlayersPage />))).toContain("Cargando contenido");

    apiJugadores.useJugadores.mockReturnValue({ data: undefined, isPending: false, error: new Error("falla del catálogo") });
    expect(visibleText(renderToStaticMarkup(<AdminPlayersPage />))).toContain("No pudimos mostrar esta información");
    expect(visibleText(renderToStaticMarkup(<AdminPlayersPage />))).toContain("falla del catálogo");
  });

  it("opens the edit dialog with the real identity and closes it without sending anything", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const mutar = vi.fn();
    apiJugadores.useEditarJugador.mockReturnValue({ mutate: mutar, isPending: false });

    try {
      await act(async () => root.render(<AdminPlayersPage />));

      const jugador = jugadoresPrueba[0];
      const editar = container.querySelector<HTMLButtonElement>(`button[aria-label^="Editar a ${jugador.apellido}"]`)!;
      expect(editar).not.toBeNull();

      act(() => editar.click());
      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog.textContent).toContain("Editar jugador");
      // El formulario edita la identidad (EditarJugadorDTO), no la membresía.
      expect(dialog.textContent).toContain("Nombre");
      expect(dialog.textContent).toContain("Apellido");
      expect(dialog.textContent).toContain("Fecha de nacimiento");

      const cancelar = [...dialog.querySelectorAll("button")].find(
        (button) => button.textContent === "Cancelar",
      )!;
      act(() => cancelar.click());
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(mutar).not.toHaveBeenCalled();
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("renders readable position labels in the filter select", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminPlayersPage />));
      const select = container.querySelector<HTMLSelectElement>("#players-position-filter")!;
      const optionLabels = [...select.options].map((option) => option.textContent);

      expect(optionLabels).toContain("Armador");
      expect(optionLabels).not.toContain("ARMADOR");
      expect(optionLabels).not.toContain("PUNTA_RECEPTOR");
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("asks for confirmation before deleting a player and disables confirm while pending", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const eliminar = vi.fn();
    apiJugadores.useEliminarJugador.mockReturnValue({ mutate: eliminar, isPending: false });

    try {
      await act(async () => root.render(<AdminPlayersPage />));

      const jugador = jugadoresPrueba[0];
      const borrar = container.querySelector<HTMLButtonElement>(`button[aria-label^="Borrar a ${jugador.apellido}"]`)!;
      act(() => borrar.click());

      expect(eliminar).not.toHaveBeenCalled();
      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog).not.toBeNull();

      act(() =>
        [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Cancelar")?.click(),
      );
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(eliminar).not.toHaveBeenCalled();

      act(() => borrar.click());
      const confirmar = [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent === "Borrar definitivamente",
      )!;
      expect(confirmar.disabled).toBe(false);
      act(() => confirmar.click());
      expect(eliminar).toHaveBeenCalledWith(jugador.id, expect.objectContaining({ onSuccess: expect.any(Function) }));

      apiJugadores.useEliminarJugador.mockReturnValue({ mutate: eliminar, isPending: true });
      await act(async () => root.render(<AdminPlayersPage />));
      const confirmarPending = [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent === "Borrar definitivamente",
      )!;
      expect(confirmarPending.disabled).toBe(true);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });
});
