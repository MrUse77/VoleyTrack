/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CIUDAD,
  LUCIA,
  MARTINA,
  RIVER,
  equiposPrueba,
  estadisticasDeEquipo,
  partidoFinalizado,
  partidosPrueba,
  plantelRiver,
} from "../public/datosPrueba";
import { AdminTeamDetailPage } from "./AdminTeamDetailPage";
import { AdminTeamMatchesPage } from "./AdminTeamMatchesPage";
import { AdminTeamRosterPage } from "./AdminTeamRosterPage";
import { AdminTeamStatsPage } from "./AdminTeamStatsPage";

let teamId = RIVER;

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, children, to, ...props }: { activeOptions?: unknown; children: ReactNode; to: string; "aria-current"?: "page" } & ComponentPropsWithoutRef<"a">) => {
    // `activeOptions` is the exactness option the app's own Link
    // (components/navigation/NavigationLink) always passes; a plain anchor has no such
    // attribute, so the option is consumed here instead of leaking into the markup.
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search: {} }),
  useParams: () => ({ id: teamId }),
  useNavigate: () => vi.fn(),
}));

// El recorrido del equipo comparte la vista del lado público: identidad real
// (GET del equipo), plantel real y los partidos del equipo con las pizarras de
// los finalizados como resultado.
const apiEquipos = vi.hoisted(() => ({
  useEquipo: vi.fn<(...args: any[]) => any>(),
  usePlantel: vi.fn<(...args: any[]) => any>(),
  useEditarEquipo: vi.fn<(...args: any[]) => any>(),
  useEliminarEquipo: vi.fn<(...args: any[]) => any>(),
  useAsignarJugador: vi.fn<(...args: any[]) => any>(),
  useEditarMiembro: vi.fn<(...args: any[]) => any>(),
  useDesasignarJugador: vi.fn<(...args: any[]) => any>(),
  // La etiqueta legible de la posición la define la capa de datos.
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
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

const equipoRiver = equiposPrueba.find((equipo) => equipo.id === RIVER)!;
const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

// La pizarra del finalizado con estadísticas reales: River 3-1 Ciudad y los
// puntos de Lucía en el agregado.
const pizarraFinalizado = {
  setsLocal: 3,
  setsVisitante: 1,
  equipoLocal: { id: RIVER, nombre: "River Plate" },
  equipoVisitante: { id: CIUDAD, nombre: "Ciudad Voley" },
  estadisticas: {
    partidoId: partidoFinalizado.id,
    equipoLocal: estadisticasDeEquipo(RIVER, "River Plate", [
      { jugadorId: LUCIA, nombre: "Lucía", apellido: "Álvarez", puntos: 12 },
    ]),
    equipoVisitante: estadisticasDeEquipo(CIUDAD, "Ciudad Voley", [
      { jugadorId: MARTINA, nombre: "Martina", apellido: "Fernández", puntos: 9 },
    ]),
    sets: [],
  },
};

function sembrarDatos() {
  teamId = RIVER;
  apiEquipos.useEquipo.mockImplementation((id: string) =>
    id === RIVER ? ok(equipoRiver) : { data: undefined, isPending: false, error: new Error("Equipo inexistente") },
  );
  apiEquipos.usePlantel.mockImplementation((id: string) => ok(id === RIVER ? plantelRiver : []));
  apiPartidos.usePartidos.mockReturnValue(ok(partidosPrueba));
  apiPartidos.usePizarras.mockImplementation((ids: readonly string[]) =>
    ids.map((id) => (id === partidoFinalizado.id ? ok(pizarraFinalizado) : ok(undefined))),
  );
  apiEquipos.useEditarEquipo.mockImplementation(() => ({ mutate: vi.fn(), isPending: false }));
  apiEquipos.useEliminarEquipo.mockImplementation(() => ({ mutate: vi.fn(), isPending: false }));
  apiEquipos.useAsignarJugador.mockImplementation(() => ({ mutate: vi.fn(), isPending: false }));
  apiEquipos.useEditarMiembro.mockImplementation(() => ({ mutate: vi.fn(), isPending: false }));
  apiEquipos.useDesasignarJugador.mockImplementation(() => ({ mutate: vi.fn(), isPending: false }));
}

describe("admin team detail", () => {
  beforeEach(() => {
    sembrarDatos();
  });

  it("renders the design's page head and its four tab destinations", () => {
    const html = renderToStaticMarkup(<AdminTeamDetailPage />);
    const text = visibleText(html);

    expect(text).toContain(equipoRiver.nombreClub);
    expect(text).toContain(equipoRiver.entrenador ?? "");
    expect(html).toContain('href="/admin/teams"');
    expect(text).toContain("Volver");
    // El registro real habilita la edición y la baja desde el detalle.
    expect(text).toContain("Editar equipo");
    expect(text).toContain("Borrar equipo");
    expect(text).toContain("Activo");

    // The design's own tab set (voleytrack-admin-ver-equipo.html) over the shared `teamTabs`,
    // one real route per label, with the current entry marked through `aria-current`.
    expect(html).toContain('href="/admin/teams/' + RIVER + '" aria-current="page"');
    expect(html).toContain('href="/admin/teams/' + RIVER + '/roster"');
    expect(html).toContain('href="/admin/teams/' + RIVER + '/matches"');
    expect(html).toContain('href="/admin/teams/' + RIVER + '/stats"');
    expect(text).toContain("Detalle");
    expect(text).toContain(`Plantel (${plantelRiver.length})`);
    expect(text).toContain("Partidos");
    expect(text).toContain("Estadísticas");
  });

  it("renders the Perfil and Rendimiento regions with the real identity and results", () => {
    const html = renderToStaticMarkup(<AdminTeamDetailPage />);
    const text = visibleText(html);

    expect(text).toContain("Perfil");
    expect(text).toContain("Nombre");
    expect(text).toContain("Entrenador");
    expect(text).toContain("Jugadores");
    expect(text).toContain("Rendimiento");
    expect(text).toContain("ÚLTIMOS 5");
    // Sede y Torneo no se publican en el backend: las filas no se renderizan
    // en lugar de imprimir valores inventados.
    expect(text).not.toContain("Sede");
    expect(text).not.toContain("Torneo");
    // El resultado real del finalizado: victoria de River 3-1 por la pizarra.
    expect(text).toContain("V 3-1");
    expect(text).toContain("PRÓXIMO");
  });

  it("renders the roster table with the real membership and the honest height dash", () => {
    const html = renderToStaticMarkup(<AdminTeamRosterPage />);
    const text = visibleText(html);

    expect(text).toContain("Jugador");
    expect(text).toContain("Posición");
    expect(text).toContain("Altura");
    expect(text).toContain("Dorsal");
    // La membresía real del plantel.
    const miembro = plantelRiver[0];
    expect(text).toContain(`${miembro.nombre} ${miembro.apellido}`);
    expect(text).toContain(String(miembro.dorsal));
    // La altura no la publica el backend: la celda queda en la raya.
    expect(text).toContain("—");
    // Las acciones de gestión de la membresía.
    expect(text).toContain("Asignar jugador");
    expect(text).toContain("Editar");
    expect(text).toContain("Quitar");
    expect(html).toContain('scope="col"');
  });

  it("renders the Partidos tab with the real mini-match rows and the Estadísticas tab with the honest empty states", () => {
    const matches = visibleText(renderToStaticMarkup(<AdminTeamMatchesPage />));
    expect(matches).toContain("Partidos");
    expect(matches).toContain("River Plate vs Ciudad Voley");
    // El marcador de la pizarra del finalizado.
    expect(matches).toContain("3-1");
    expect(matches).toContain("VICTORIA");

    const stats = visibleText(renderToStaticMarkup(<AdminTeamStatsPage />));
    expect(stats).toContain("Equipo");
    expect(stats).toContain("Jugadores");
    expect(stats).toContain("TOP 5");
    // Las estadísticas reales del agregado de pizarras: puntos, ataques,
    // bloqueos y saques de los partidos finalizados.
    expect(stats).toContain("Puntos");
    expect(stats).toContain("Ataques");
    expect(stats).toContain("Bloqueos");
    expect(stats).toContain("Saques");
    // El top de anotadores sale de las estadísticas del partido finalizado.
    expect(stats).toContain("Lucía Álvarez");
    expect(stats).toContain("12 pts");
  });

  it("renders the unknown-id fallback when the real catalog rejects the id", () => {
    teamId = "equipo-inexistente";
    const html = renderToStaticMarkup(<AdminTeamDetailPage />);

    expect(visibleText(html)).toContain("Equipo no encontrado");
    expect(html).toContain('href="/admin/teams"');
  });

  it("opens the edit dialog with the real identity and cancels without sending anything", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      await act(async () => root.render(<AdminTeamDetailPage />));

      const editar = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "Editar equipo",
      );
      expect(editar).not.toBeNull();

      act(() => editar!.click());
      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog.textContent).toContain("Editar equipo");
      expect(dialog.textContent).toContain("Nombre del club");

      const cancelar = [...dialog.querySelectorAll("button")].find(
        (button) => button.textContent === "Cancelar",
      )!;
      act(() => cancelar.click());
      expect(container.querySelector('[role="dialog"]')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });

  it("asks for confirmation before removing a roster member and disables confirm while pending", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const desasignar = vi.fn();
    apiEquipos.useDesasignarJugador.mockReturnValue({ mutate: desasignar, isPending: false });

    try {
      await act(async () => root.render(<AdminTeamRosterPage />));

      const miembro = plantelRiver[0];
      const quitar = container.querySelector<HTMLButtonElement>(
        `button[aria-label="Quitar a ${miembro.nombre} ${miembro.apellido} del plantel"]`,
      )!;
      act(() => quitar.click());

      expect(desasignar).not.toHaveBeenCalled();
      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog).not.toBeNull();

      act(() =>
        [...dialog.querySelectorAll("button")].find((button) => button.textContent === "Cancelar")?.click(),
      );
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(desasignar).not.toHaveBeenCalled();

      act(() => quitar.click());
      const confirmar = [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent === "Quitar del plantel",
      )!;
      expect(confirmar.disabled).toBe(false);
      act(() => confirmar.click());
      expect(desasignar).toHaveBeenCalledWith(miembro.id, expect.objectContaining({ onSuccess: expect.any(Function) }));

      apiEquipos.useDesasignarJugador.mockReturnValue({ mutate: desasignar, isPending: true });
      await act(async () => root.render(<AdminTeamRosterPage />));
      const confirmarPending = [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent === "Quitar del plantel",
      )!;
      expect(confirmarPending.disabled).toBe(true);
    } finally {
      await act(async () => root.unmount());
      container.remove();
    }
  });
});
