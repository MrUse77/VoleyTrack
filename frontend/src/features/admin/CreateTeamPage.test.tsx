/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreateTeamPage } from "./CreateTeamPage";

const routerMocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => ({ search: {} }),
  useNavigate: () => routerMocks.navigate,
}));

// La operación real es el CrearEquipoDTO del backend (CU-08): equipo y
// plantel en un solo pedido.
const apiEquipos = vi.hoisted(() => ({
  useCrearEquipo: vi.fn<(...args: any[]) => any>(),
  posiciones: [
    { value: "ARMADOR", label: "Armador" },
    { value: "PUNTA_RECEPTOR", label: "Punta receptor" },
    { value: "OPUESTO", label: "Opuesto" },
    { value: "CENTRAL", label: "Central" },
    { value: "LIBERO", label: "Líbero" },
  ],
}));

vi.mock("../../api/equipos", () => apiEquipos);

function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function controlByLabel(container: HTMLElement, labelText: string): HTMLElement {
  const label = [...container.querySelectorAll("label")].find((candidate) => candidate.textContent === labelText);
  const controlId = label?.htmlFor;

  if (!controlId) {
    throw new Error(`Missing control label: ${labelText}`);
  }

  return container.querySelector<HTMLElement>(`#${controlId}`)!;
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("CreateTeamPage", () => {
  let mutar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    routerMocks.navigate.mockReset();
    mutar = vi.fn();
    apiEquipos.useCrearEquipo.mockReturnValue({ mutate: mutar, isPending: false });
  });

  it("SSR renders the design's two cards and its form actions", () => {
    const html = renderToStaticMarkup(<CreateTeamPage />);
    const text = visibleText(html);

    expect(text).toContain("Crear equipo");
    expect(text).toContain("Registrá un club con su entrenador y su plantel de jugadores.");
    expect(text).toContain("Datos del club");
    expect(text).toContain("OBLIGATORIO");
    expect(text).toContain("Nombre del club");
    expect(text).toContain("Entrenador");
    expect(text).toContain("Plantel");
    expect(text).toContain("JUGADORES");
    expect(text).toContain("Todavía no cargaste jugadores");
    expect(text).toContain("Agregar jugador");
    expect(text).toContain("Cancelar");
    expect(text).toContain("Crear");
    // The design's `.file-field` needs an upload path the app does not have, so the region is
    // not rendered rather than shipped as a control that does nothing.
    expect(html).not.toContain("Escudo");
    expect(html).not.toContain('type="file"');
  });

  it("links Volver and Cancelar to the teams administration page", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));

      const links = [...container.querySelectorAll("a")];
      expect(links.find((link) => link.textContent?.includes("Volver"))?.getAttribute("href")).toBe("/admin/teams");
      expect(links.find((link) => link.textContent === "Cancelar")?.getAttribute("href")).toBe("/admin/teams");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("validates the club name locally before touching the real operation", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));
      const clubName = controlByLabel(container, "Nombre del club") as HTMLInputElement;
      const entrenador = controlByLabel(container, "Entrenador") as HTMLInputElement;

      act(() => {
        setInputValue(clubName, "Nuevo Club Vóley");
        setInputValue(entrenador, "Marcelo Gallardo");
      });
      expect(clubName.value).toBe("Nuevo Club Vóley");
      expect(entrenador.value).toBe("Marcelo Gallardo");

      // FA-01: datos incompletos.
      act(() => {
        setInputValue(clubName, "");
        setInputValue(entrenador, "");
      });
      act(() => container.querySelector("form")!.requestSubmit());
      expect(container.textContent).toContain("Completá el nombre del club.");
      expect(mutar).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("opens the design's create-player dialog from the roster button as local state", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));

      // The dialog is component state, not a route: the create screen declares no search
      // contract, so no link may carry a modal query.
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(container.querySelector('a[href*="modal="]')).toBeNull();

      const addPlayer = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "Agregar jugador",
      );
      expect(addPlayer).not.toBeNull();

      act(() => addPlayer!.click());

      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog.getAttribute("aria-modal")).toBe("true");
      expect(dialog.textContent).toContain("Crear jugador");
      expect(dialog.textContent).toContain("Integrante del plantel");
      expect(dialog.textContent).toContain("Cancelar");
      expect(dialog.textContent).toContain("Agregar");
      // El formulario real del jugador del plantel.
      expect(dialog.textContent).toContain("Apellido");
      expect(dialog.textContent).toContain("Fecha de nacimiento");
      expect(dialog.querySelector('button[aria-label="Cerrar"]')).not.toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("validates the player fields and adds a removable roster chip", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));

      act(() =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Agregar jugador")
          ?.click(),
      );

      const form = container.querySelector<HTMLFormElement>("#create-team-player-form")!;
      const nombre = controlByLabel(container, "Nombre") as HTMLInputElement;
      const apellido = controlByLabel(container, "Apellido") as HTMLInputElement;
      const fecha = controlByLabel(container, "Fecha de nacimiento") as HTMLInputElement;
      const dorsal = controlByLabel(container, "Dorsal") as HTMLInputElement;
      const posicion = controlByLabel(container, "Posición") as HTMLSelectElement;

      act(() => form.requestSubmit());
      expect(nombre.getAttribute("aria-invalid")).toBe("true");
      expect(apellido.getAttribute("aria-invalid")).toBe("true");
      expect(fecha.getAttribute("aria-invalid")).toBe("true");
      expect(dorsal.getAttribute("aria-invalid")).toBe("true");
      expect(posicion.getAttribute("aria-invalid")).toBe("true");
      expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
        "Completá los campos obligatorios",
      );

      act(() => {
        setInputValue(nombre, "Sofía");
        setInputValue(apellido, "Fernández");
        setInputValue(fecha, "2003-08-02");
        setInputValue(dorsal, "18");
        setSelectValue(posicion, "CENTRAL");
      });
      act(() => form.requestSubmit());

      // The dialog closed and the roster now holds one removable chip.
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(container.querySelectorAll('[data-testid="create-team-squad-item"]')).toHaveLength(1);
      expect(container.textContent).toContain("Fernández, Sofía");
      // El chip real lleva la posición del dominio, la fecha de nacimiento y el dorsal.
      expect(container.textContent).toContain("Central · Nació el 2003-08-02 · Dorsal #18");

      const remove = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Quitar a Fernández, Sofía del plantel"]',
      );
      expect(remove).not.toBeNull();

      act(() => remove!.click());

      expect(container.querySelectorAll('[data-testid="create-team-squad-item"]')).toHaveLength(0);
      expect(container.textContent).toContain("Todavía no cargaste jugadores");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("submits the real CrearEquipoDTO and navigates to the list", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));
      const clubName = controlByLabel(container, "Nombre del club") as HTMLInputElement;
      const entrenador = controlByLabel(container, "Entrenador") as HTMLInputElement;

      act(() => {
        setInputValue(clubName, "Nuevo Club Vóley");
        setInputValue(entrenador, "Marcelo Gallardo");
      });

      // El plantel vacío es válido: el backend permite el listado vacío.
      act(() => container.querySelector("form")!.requestSubmit());

      expect(mutar).toHaveBeenCalledWith(
        {
          nombreClub: "Nuevo Club Vóley",
          entrenador: "Marcelo Gallardo",
          jugadores: [],
        },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );

      const llamado = mutar.mock.calls[0][1];
      act(() => llamado.onSuccess());
      expect(routerMocks.navigate).toHaveBeenCalledWith({ to: "/admin/teams" });
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("reports the backend error on the design's error line", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));
      const clubName = controlByLabel(container, "Nombre del club") as HTMLInputElement;

      act(() => setInputValue(clubName, "Nuevo Club Vóley"));
      act(() => container.querySelector("form")!.requestSubmit());

      const llamado = mutar.mock.calls[0][1];
      act(() => llamado.onError(new Error("Ya existe un equipo con ese nombre")));
      expect(container.textContent).toContain("Ya existe un equipo con ese nombre");
      expect(routerMocks.navigate).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("closes the player dialog on Cancelar without touching the roster", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateTeamPage />));

      act(() =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Agregar jugador")
          ?.click(),
      );
      expect(container.querySelector('[role="dialog"]')).not.toBeNull();

      act(() =>
        [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
          .find((button) => button.textContent === "Cancelar")
          ?.click(),
      );

      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(container.querySelectorAll('[data-testid="create-team-squad-item"]')).toHaveLength(0);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("assigns unique local IDs after removing a player so deleting another keeps the third", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    const agregarJugador = (nombre: string, apellido: string, dorsal: string, posicion: string) => {
      act(() =>
        [...container.querySelectorAll("button")]
          .find((button) => button.textContent === "Agregar jugador")
          ?.click(),
      );
      const form = container.querySelector<HTMLFormElement>("#create-team-player-form")!;
      act(() => {
        setInputValue(controlByLabel(container, "Nombre") as HTMLInputElement, nombre);
        setInputValue(controlByLabel(container, "Apellido") as HTMLInputElement, apellido);
        setInputValue(controlByLabel(container, "Fecha de nacimiento") as HTMLInputElement, "2002-01-01");
        setInputValue(controlByLabel(container, "Dorsal") as HTMLInputElement, dorsal);
        setSelectValue(controlByLabel(container, "Posición") as HTMLSelectElement, posicion);
      });
      act(() => form.requestSubmit());
    };

    try {
      act(() => root.render(<CreateTeamPage />));

      agregarJugador("Sofía", "Fernández", "1", "ARMADOR");
      agregarJugador("Lucía", "Álvarez", "2", "CENTRAL");

      act(() =>
        container.querySelector<HTMLButtonElement>('button[aria-label="Quitar a Fernández, Sofía del plantel"]')?.click(),
      );
      agregarJugador("Camila", "Sosa", "3", "LIBERO");

      act(() =>
        container.querySelector<HTMLButtonElement>('button[aria-label="Quitar a Álvarez, Lucía del plantel"]')?.click(),
      );

      const items = container.querySelectorAll('[data-testid="create-team-squad-item"]');
      expect(items).toHaveLength(1);
      expect(items[0]?.textContent).toContain("Sosa, Camila");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
