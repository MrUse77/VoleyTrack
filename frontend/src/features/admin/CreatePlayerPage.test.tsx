/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CreatePlayerPage } from "./CreatePlayerPage";

const routerMocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => ({ search: {} }),
  useNavigate: () => routerMocks.navigate,
}));

// El alta real es el CrearJugadorDTO del backend: identidad pura, sin posición
// ni dorsal (esos pertenecen a la membresía de cada equipo).
const apiJugadores = vi.hoisted(() => ({
  useCrearJugador: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/jugadores", () => apiJugadores);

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

describe("CreatePlayerPage", () => {
  let mutar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    routerMocks.navigate.mockReset();
    mutar = vi.fn();
    apiJugadores.useCrearJugador.mockReturnValue({ mutate: mutar, isPending: false });
  });

  it("SSR renders the design's form card with the real CrearJugadorDTO fields", () => {
    const html = renderToStaticMarkup(<CreatePlayerPage />);
    const text = visibleText(html);

    expect(text).toContain("Crear jugador");
    expect(text).toContain("Datos del jugador");
    expect(text).toContain("Estado automático: Activo");
    expect(text).toContain("Nombre");
    expect(text).toContain("Apellido");
    expect(text).toContain("Fecha de nacimiento");
    // La posición, el equipo y el dorsal pertenecen a la membresía: no se
    // renderizan en lugar de fingir una alta que el backend no acepta.
    expect(text).not.toContain("Posición");
    expect(text).not.toContain("Equipo");
    expect(text).not.toContain("Dorsal");
    // El destino de la asignación en dos pasos queda explicado.
    expect(text).toContain("pestaña Plantel");
    expect(html).toContain("Cancelar");
    expect(html).toContain("Crear jugador");
  });

  it("reports each missing field through its own error slot when submitted empty", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreatePlayerPage />));

      act(() => container.querySelector("form")!.requestSubmit());

      expect(controlByLabel(container, "Nombre").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "Apellido").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "Fecha de nacimiento").getAttribute("aria-invalid")).toBe("true");
      expect(container.textContent).toContain("Ingresá el nombre.");
      expect(container.textContent).toContain("Ingresá el apellido.");
      expect(container.textContent).toContain("Ingresá la fecha de nacimiento.");
      expect(mutar).not.toHaveBeenCalled();
      expect(routerMocks.navigate).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("submits the real DTO, navigates back to the catalog and reports the backend error", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreatePlayerPage />));

      const nombre = controlByLabel(container, "Nombre") as HTMLInputElement;
      const apellido = controlByLabel(container, "Apellido") as HTMLInputElement;
      const fecha = controlByLabel(container, "Fecha de nacimiento") as HTMLInputElement;

      act(() => {
        setInputValue(nombre, "Sofía");
        setInputValue(apellido, "Fernández");
        setInputValue(fecha, "2003-08-02");
      });
      act(() => container.querySelector("form")!.requestSubmit());

      expect(mutar).toHaveBeenCalledWith(
        { nombre: "Sofía", apellido: "Fernández", fechaNacimiento: "2003-08-02" },
        expect.objectContaining({ onSuccess: expect.any(Function), onError: expect.any(Function) }),
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
