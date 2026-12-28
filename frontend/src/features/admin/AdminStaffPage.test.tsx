/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminStaffPage } from "./AdminStaffPage";

const routerMocks = vi.hoisted(() => ({
  location: { search: {} as Record<string, unknown> },
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => routerMocks.location,
  useNavigate: () => routerMocks.navigate,
}));

// El alta real de planilleros (POST del backend, ADMIN). El backend no publica
// listado del staff, así que la pantalla no muestra filas que no existan.
const apiUsuarios = vi.hoisted(() => ({
  useCrearPlanillero: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/usuarios", () => apiUsuarios);

const creadoBase = {
  id: 7,
  nombre: "Ana",
  apellido: "Peralta",
  dni: "30123456",
  telefono: "3415551234",
  email: "ana@voleytrack.com",
  passwordTemporal: "temporal-1a2b",
};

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

// Fuera del router real la navegación no mueve la URL: el diálogo se abre por
// el contrato de búsqueda de la ruta (`?nuevo=1`), que es como el botón lleva.
function abrirDialogoPorRuta() {
  routerMocks.location.search = { nuevo: true };
}

describe("AdminStaffPage", () => {
  let mutar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    routerMocks.location.search = {};
    routerMocks.navigate.mockReset();
    mutar = vi.fn();
    apiUsuarios.useCrearPlanillero.mockReturnValue({ mutate: mutar, isPending: false });
  });

  it("renders the design's screen without pretending fixture rows are real data", () => {
    const html = renderToStaticMarkup(<AdminStaffPage />);
    const text = visibleText(html);

    // El & llega escapado en el HTML estático.
    expect(text).toContain("gestión");
    expect(text).toContain("Staff");
    expect(text).toContain("+ Nuevo integrante");
    // Estado explícito: el backend todavía no publica listado, edición ni baja.
    expect(text).toContain("backend todavía no publica listado");
    // Sin filas fingidas: el estado vacío propio de la sesión.
    expect(text).toContain("Sin planilleros registrados");
    expect(text).not.toContain("Peralta");
    expect(text).not.toContain("Editar");
  });

  it("opens the create dialog from the route's search contract", () => {
    // La ruta sigue el contrato de búsqueda del router: `?nuevo=1` abre el diálogo.
    routerMocks.location.search = { nuevo: true };
    const porUrl = renderToStaticMarkup(<AdminStaffPage />);
    expect(porUrl).toContain('role="dialog"');
  });

  it("renders the create dialog with the real PlanilleroDTO fields", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      abrirDialogoPorRuta();
      act(() => root.render(<AdminStaffPage />));

      const dialog = container.querySelector('[role="dialog"]')!;
      expect(dialog.textContent).toContain("Nuevo planillero");
      expect(dialog.textContent).toContain("Nombre");
      expect(dialog.textContent).toContain("Apellido");
      expect(dialog.textContent).toContain("DNI");
      expect(dialog.textContent).toContain("Teléfono");
      expect(dialog.textContent).toContain("Email");
      // Los roles y el torneo asignado del prototipo no tienen contrapartida.
      expect(dialog.textContent).not.toContain("Rol");
      expect(dialog.textContent).not.toContain("Torneo asignado");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("reports the missing fields through their own error slots", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      abrirDialogoPorRuta();
      act(() => root.render(<AdminStaffPage />));

      act(() => container.querySelector<HTMLFormElement>("#staff-form")!.requestSubmit());

      expect(controlByLabel(container, "Nombre").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "Apellido").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "DNI").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "Teléfono").getAttribute("aria-invalid")).toBe("true");
      expect(controlByLabel(container, "Email").getAttribute("aria-invalid")).toBe("true");
      expect(container.textContent).toContain("Ingresá el email.");
      expect(mutar).not.toHaveBeenCalled();

      // Un email mal formado también se reporta en su propio slot.
      act(() => setInputValue(controlByLabel(container, "Email") as HTMLInputElement, "no-es-un-email"));
      act(() => container.querySelector<HTMLFormElement>("#staff-form")!.requestSubmit());
      expect(container.textContent).toContain("Ingresá un email válido.");
      expect(mutar).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("submits the real DTO, shows the temporal password once and keeps the created row in the session", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      abrirDialogoPorRuta();
      act(() => root.render(<AdminStaffPage />));

      act(() => {
        setInputValue(controlByLabel(container, "Nombre") as HTMLInputElement, "Ana");
        setInputValue(controlByLabel(container, "Apellido") as HTMLInputElement, "Peralta");
        setInputValue(controlByLabel(container, "DNI") as HTMLInputElement, "30123456");
        setInputValue(controlByLabel(container, "Teléfono") as HTMLInputElement, "3415551234");
        setInputValue(controlByLabel(container, "Email") as HTMLInputElement, "ana@voleytrack.com");
      });
      act(() => container.querySelector<HTMLFormElement>("#staff-form")!.requestSubmit());

      expect(mutar).toHaveBeenCalledWith(
        {
          nombre: "Ana",
          apellido: "Peralta",
          dni: "30123456",
          telefono: "3415551234",
          email: "ana@voleytrack.com",
        },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );

      // El alta responde con la clave temporal de una sola vez.
      const llamado = mutar.mock.calls[0][1];
      act(() => llamado.onSuccess(creadoBase));

      // El diálogo cerró, la clave se muestra una vez y la fila queda en el
      // registro de la sesión (dato real de esta sesión, no un fixture).
      expect(container.querySelector('[role="dialog"]')).toBeNull();
      expect(container.textContent).toContain("temporal-1a2b");
      expect(container.textContent).toContain("no vuelve a mostrarse");
      expect(container.textContent).toContain("Peralta, Ana");
      expect(container.textContent).toContain("ana@voleytrack.com");
      expect(container.textContent).toContain("30123456");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("shows the backend error message for a rejected alta", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      abrirDialogoPorRuta();
      act(() => root.render(<AdminStaffPage />));

      act(() => {
        setInputValue(controlByLabel(container, "Nombre") as HTMLInputElement, "Ana");
        setInputValue(controlByLabel(container, "Apellido") as HTMLInputElement, "Peralta");
        setInputValue(controlByLabel(container, "DNI") as HTMLInputElement, "30123456");
        setInputValue(controlByLabel(container, "Teléfono") as HTMLInputElement, "3415551234");
        setInputValue(controlByLabel(container, "Email") as HTMLInputElement, "ana@voleytrack.com");
      });
      act(() => container.querySelector<HTMLFormElement>("#staff-form")!.requestSubmit());

      const llamado = mutar.mock.calls[0][1];
      act(() => llamado.onError(new Error("El email ya está registrado")));
      expect(container.textContent).toContain("El email ya está registrado");
      expect(container.querySelector('[data-testid="staff-password-reveal"]')).toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("reopens the create dialog when navigating back to ?nuevo=true after closing it", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      routerMocks.location = { search: { nuevo: true } };
      act(() => root.render(<AdminStaffPage />));
      expect(container.querySelector('[role="dialog"]')).not.toBeNull();

      act(() =>
        [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
          .find((button) => button.textContent === "Cancelar")
          ?.click(),
      );
      expect(container.querySelector('[role="dialog"]')).toBeNull();

      routerMocks.location = { search: {} };
      act(() => root.render(<AdminStaffPage />));

      routerMocks.location = { search: { nuevo: true } };
      act(() => root.render(<AdminStaffPage />));
      expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
