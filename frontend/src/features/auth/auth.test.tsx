// @vitest-environment jsdom
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

// jsdom no marca el entorno de act de React; los formularios usan act para
// estado y efectos.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import type { ReactNode } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cambiarPassword, cerrarSesion, iniciarSesion } from "../../api/auth";
import { navegarALogin, navegarSegunSesion } from "../../api/navegacion";
import { obtenerSesion, type Sesion } from "../../api/session";
import { ChangePasswordPage } from "./ChangePasswordPage";
import { LoginPage } from "./LoginPage";

// La UI de auth se prueba contra los servicios de la capa api simulados: el
// contrato de cada pantalla es llamar a su servicio y reaccionar a su
// resultado; el comportamiento de los servicios se cubre en src/api.
vi.mock("../../api/auth", () => ({
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  cambiarPassword: vi.fn(),
}));
vi.mock("../../api/navegacion", () => ({
  navegarALogin: vi.fn(),
  navegarACambioPassword: vi.fn(),
  navegarSegunSesion: vi.fn(),
}));
vi.mock("../../api/session", () => ({
  obtenerSesion: vi.fn(),
}));

const SESION_FALSA: Sesion = { token: "jwt", rol: "ADMIN", debeCambiarPassword: false };

function rechazo(estado: number, mensaje: string): AxiosError {
  const respuesta = {
    data: { status: estado, error: "Error", mensaje },
    status: estado,
    statusText: "Error",
    headers: {},
    config: {} as InternalAxiosRequestConfig,
  } as AxiosResponse;
  return new AxiosError(
    "Solicitud rechazada",
    "ERR_BAD_REQUEST",
    {} as InternalAxiosRequestConfig,
    undefined,
    respuesta,
  );
}

function renderPage(pagina: ReactNode = <LoginPage />) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(pagina));
  return { container, root };
}

function getControlByLabel<Control extends HTMLInputElement>(container: HTMLElement, labelText: string) {
  const label = [...container.querySelectorAll("label")].find((candidate) => candidate.textContent === labelText);
  const controlId = label?.htmlFor;

  if (!controlId) {
    throw new Error(`Missing control label: ${labelText}`);
  }

  return container.querySelector<Control>(`#${controlId}`)!;
}

function setInputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function announcedMessages(container: HTMLElement) {
  return [...container.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent);
}

function submitButton(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>("button[type='submit']");
  if (!button) throw new Error("Missing submit button");
  return button;
}

async function enviar(container: HTMLElement) {
  const form = container.querySelector("form")!;
  await act(async () => {
    form.requestSubmit();
  });
}

beforeEach(() => {
  vi.mocked(iniciarSesion).mockReset();
  vi.mocked(cerrarSesion).mockReset();
  vi.mocked(cambiarPassword).mockReset();
  vi.mocked(navegarALogin).mockReset();
  vi.mocked(navegarSegunSesion).mockReset();
  vi.mocked(obtenerSesion).mockReset().mockReturnValue(null);
});

describe("auth feature pages", () => {
  it("renders the design's login split and its branding column", () => {
    const html = renderToStaticMarkup(<LoginPage />);

    // Design: voleytrack-login.html:42 —
    // `.login-wrap{display:grid;grid-template-columns:640px 1fr;min-height:100vh}`.
    // The app previously split into 4fr/5fr, which only coincides with 640/800 at a
    // 1440px viewport, and showed the panel on mobile where the design hides it.
    expect(html).toContain("min-[920px]:grid-cols-[640px_minmax(0,1fr)]");
    expect(html).toContain("min-h-svh");
    expect(html).not.toContain("min-w-[1440px]");
    expect(html).not.toContain("4fr");
    // Design: line 62 — `@media(max-width:920px){.branding{display:none}}`.
    expect(html).toContain("min-[920px]:flex");
    // Design: lines 44-46 — the 48px/900 -0.03em wordmark, the mark beside it and the
    // --muted claim capped at 32ch.
    expect(html).toContain("VoleyTrack");
    expect(html).toContain("text-[48px]");
    expect(html).toContain("tracking-[-0.03em]");
    expect(html).toContain("max-w-[32ch]");
    // The design's own sentence opens with "Panel de administración —" and this app has
    // ONE login for every role, so the role frame is dropped and the design's list kept.
    expect(html).toContain("Gestión de staff, equipos, jugadores y torneos.");
    expect(html).not.toContain("Panel de administración");
    // The design's stylesheet declares .brand-stats (lines 47-49) but its markup renders
    // no statistics block, so none is invented here.
    expect(html).not.toContain("brand-stat");
  });

  it("renders the design's form box, role-neutral copy and un-prefilled controls", () => {
    const html = renderToStaticMarkup(<LoginPage />);

    // Design: line 78 is `<h1>Admin</h1>` — a role label on a screen this app shares
    // between roles — so the slot carries the screen's own name, in the same words the
    // design puts on its submit control. Line 53's "Acceso restringido." stays; its
    // "Demo: cualquier email válido." clause leaves with the demo credentials.
    expect(html).toContain("Iniciar sesión");
    expect(html).toContain("Acceso restringido.");
    expect(html).not.toContain("Admin");
    expect(html).not.toContain("Demo");

    expect(html).toContain('id="login-email"');
    expect(html).toContain('for="login-email"');
    expect(html).toContain('id="login-password"');
    expect(html).toContain('for="login-password"');
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).toContain('type="password"');
    expect(html).toContain('placeholder="usuario@voleytrack.com"');
    expect(html).toContain('placeholder="••••••••"');
    expect(html).toContain('value=""');
    // Design: line 85 — `Iniciar sesión →`.
    expect(html).toContain("Iniciar sesión →");

    // Design: line 51 — `.form-box{width:100%;max-width:480px}`, a bare column rather
    // than a `.card`.
    expect(html).toContain("max-w-[480px]");
    expect(html).not.toContain("rounded-2xl");
    // Design: line 57 — the login control is this screen's own 48px / 10px box, not the
    // shared 46px / 12px admin control and not the 40px `.btn` pill.
    expect(html).toContain("h-12");
    expect(html).toContain("rounded-vt-sm");
    expect(html).not.toContain("rounded-full");
    expect(html).not.toContain("h-[46px]");
  });

  it("reports both fields on an empty submit, announces them and focuses the first one", () => {
    const rendered = renderPage();

    try {
      const email = getControlByLabel<HTMLInputElement>(rendered.container, "Email");
      const password = getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña");

      act(() => rendered.container.querySelector("form")!.requestSubmit());

      // The design's own two messages (lines 88-90).
      expect(announcedMessages(rendered.container)).toEqual([
        "Ingresá un email válido",
        "Contraseña muy corta",
      ]);
      // `Field` owns the wiring: the message is described by the control it belongs to.
      expect(email.getAttribute("aria-invalid")).toBe("true");
      expect(password.getAttribute("aria-invalid")).toBe("true");
      expect(
        rendered.container.querySelector(`#${email.getAttribute("aria-describedby")}`)?.textContent,
      ).toBe("Ingresá un email válido");
      expect(
        rendered.container.querySelector(`#${password.getAttribute("aria-describedby")}`)?.textContent,
      ).toBe("Contraseña muy corta");
      // Focus does not fall to the body: the first invalid control takes it, which is
      // what makes its described error reachable for a keyboard or screen-reader user.
      expect(document.activeElement).toBe(email);
      // La validación client-side fallida nunca llega a la API.
      expect(iniciarSesion).not.toHaveBeenCalled();
      expect(navegarSegunSesion).not.toHaveBeenCalled();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("clears a field's error as soon as it is edited, and keeps the other one", () => {
    const rendered = renderPage();

    try {
      const form = rendered.container.querySelector("form")!;
      const email = getControlByLabel<HTMLInputElement>(rendered.container, "Email");

      act(() => form.requestSubmit());
      expect(announcedMessages(rendered.container).length).toBe(2);

      act(() => setInputValue(email, "usuario@voleytrack.com"));

      expect(announcedMessages(rendered.container)).toEqual(["Contraseña muy corta"]);
      expect(email.getAttribute("aria-invalid")).toBeNull();
      expect(email.getAttribute("aria-describedby")).toBeNull();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("sends a well-formed pair to the API and hands the landing decision to the session flow", async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(SESION_FALSA);
    vi.mocked(navegarSegunSesion).mockResolvedValue(undefined);
    const rendered = renderPage();

    try {
      const email = getControlByLabel<HTMLInputElement>(rendered.container, "Email");
      const password = getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña");

      expect(email.value).toBe("");
      expect(password.value).toBe("");

      act(() => {
        setInputValue(email, "  usuario@voleytrack.com  ");
        setInputValue(password, "secreto");
      });
      await enviar(rendered.container);

      expect(iniciarSesion).toHaveBeenCalledWith({
        email: "usuario@voleytrack.com",
        password: "secreto",
      });
      expect(navegarSegunSesion).toHaveBeenCalledTimes(1);
      expect(announcedMessages(rendered.container)).toEqual([]);
      expect(email.getAttribute("aria-invalid")).toBeNull();
      // La navegación la hace el puente de sesión; aquí la URL no cambia.
      expect(window.location.pathname).toBe("/");
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("disables the submit while the credential check is pending", async () => {
    let resolver: ((sesion: Sesion) => void) | undefined;
    vi.mocked(iniciarSesion).mockImplementation(
      () =>
        new Promise<Sesion>((resolve) => {
          resolver = resolve;
        }),
    );
    const rendered = renderPage();

    try {
      act(() => {
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Email"), "usuario@voleytrack.com");
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña"), "secreto");
      });

      // El envío queda pendiente hasta resolver la promesa a mano, así que el
      // estado de carga se observa y luego se suelta.
      await act(async () => {
        rendered.container.querySelector("form")!.requestSubmit();
      });
      expect(submitButton(rendered.container).disabled).toBe(true);

      await act(async () => {
        resolver?.(SESION_FALSA);
      });
      expect(submitButton(rendered.container).disabled).toBe(false);
      expect(navegarSegunSesion).toHaveBeenCalledTimes(1);
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("announces the API's rejection without marking the fields invalid", async () => {
    vi.mocked(iniciarSesion).mockRejectedValue(rechazo(401, "Credenciales incorrectas"));
    const rendered = renderPage();

    try {
      const email = getControlByLabel<HTMLInputElement>(rendered.container, "Email");
      act(() => {
        setInputValue(email, "usuario@voleytrack.com");
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña"), "secreto");
      });

      await enviar(rendered.container);

      expect(announcedMessages(rendered.container)).toEqual(["Credenciales incorrectas"]);
      expect(email.getAttribute("aria-invalid")).toBeNull();
      expect(navegarSegunSesion).not.toHaveBeenCalled();
      expect(submitButton(rendered.container).disabled).toBe(false);
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("renders the canonical change-password fields and actions", () => {
    const html = renderToStaticMarkup(<ChangePasswordPage />);

    expect(html).toContain("Cambiar Contraseña");
    expect(html).toContain("Actualiza tu credencial de acceso.");
    expect(html).toContain("Contraseña Actual");
    expect(html).toContain("Nueva Contraseña");
    expect(html).toContain("Mínimo 8 caracteres");
    expect(html).toContain("Confirmar Nueva Contraseña");
    expect(html).toContain("Repite la nueva contraseña");
    expect(html).toContain('name="currentPassword"');
    expect(html).toContain('name="newPassword"');
    expect(html).toContain('name="confirmPassword"');
    expect(html).toContain("Cancelar");
  });

  it("reports every change-password check on an empty submit and focuses the first one", async () => {
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      const current = getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña Actual");
      const nueva = getControlByLabel<HTMLInputElement>(rendered.container, "Nueva Contraseña");
      const confirmacion = getControlByLabel<HTMLInputElement>(
        rendered.container,
        "Confirmar Nueva Contraseña",
      );

      await enviar(rendered.container);

      expect(announcedMessages(rendered.container)).toEqual([
        "Ingresá tu contraseña actual",
        "La contraseña nueva debe tener al menos 8 caracteres",
      ]);
      expect(current.getAttribute("aria-invalid")).toBe("true");
      expect(nueva.getAttribute("aria-invalid")).toBe("true");
      // Con ambas vacías no se marca discordancia: solo se exige al confirmar
      // contra una nueva que ya cumple el mínimo.
      expect(confirmacion.getAttribute("aria-invalid")).toBeNull();
      expect(document.activeElement).toBe(current);
      expect(cambiarPassword).not.toHaveBeenCalled();
      expect(navegarALogin).not.toHaveBeenCalled();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("keeps the backend's messages for the short new password and the mismatched confirmation", async () => {
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      act(() => {
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña Actual"), "temporal-1");
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Nueva Contraseña"), "corta");
        setInputValue(
          getControlByLabel<HTMLInputElement>(rendered.container, "Confirmar Nueva Contraseña"),
          "distinta",
        );
      });

      await enviar(rendered.container);

      expect(announcedMessages(rendered.container)).toEqual([
        "La contraseña nueva debe tener al menos 8 caracteres",
        "La contraseña nueva no coincide con la confirmación",
      ]);
      expect(cambiarPassword).not.toHaveBeenCalled();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("sends the mapped credential triple to the API and returns to the login on success", async () => {
    vi.mocked(cambiarPassword).mockResolvedValue(undefined);
    vi.mocked(navegarALogin).mockResolvedValue(undefined);
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      act(() => {
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña Actual"), "temporal-1");
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Nueva Contraseña"), "nueva-secreta");
        setInputValue(
          getControlByLabel<HTMLInputElement>(rendered.container, "Confirmar Nueva Contraseña"),
          "nueva-secreta",
        );
      });

      await enviar(rendered.container);

      expect(cambiarPassword).toHaveBeenCalledWith({
        oldPassword: "temporal-1",
        newPassword: "nueva-secreta",
        newPassword2: "nueva-secreta",
      });
      expect(navegarALogin).toHaveBeenCalledTimes(1);
      expect(announcedMessages(rendered.container)).toEqual([]);
      expect(window.location.pathname).toBe("/");
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("announces the backend's rejection of the current password and stays on the form", async () => {
    vi.mocked(cambiarPassword).mockRejectedValue(
      rechazo(409, "La contraseña actual es incorrecta"),
    );
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      act(() => {
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña Actual"), "temporal-1");
        setInputValue(getControlByLabel<HTMLInputElement>(rendered.container, "Nueva Contraseña"), "nueva-secreta");
        setInputValue(
          getControlByLabel<HTMLInputElement>(rendered.container, "Confirmar Nueva Contraseña"),
          "nueva-secreta",
        );
      });

      await enviar(rendered.container);

      expect(announcedMessages(rendered.container)).toEqual(["La contraseña actual es incorrecta"]);
      expect(navegarALogin).not.toHaveBeenCalled();
      expect(submitButton(rendered.container).disabled).toBe(false);
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("preserves leading and trailing spaces in the login password and exposes autocomplete hints", async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(SESION_FALSA);
    vi.mocked(navegarSegunSesion).mockResolvedValue(undefined);
    const rendered = renderPage();

    try {
      const email = getControlByLabel<HTMLInputElement>(rendered.container, "Email");
      const password = getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña");

      expect(email.getAttribute("autocomplete")).toBe("email");
      expect(password.getAttribute("autocomplete")).toBe("current-password");

      act(() => {
        setInputValue(email, "  usuario@voleytrack.com  ");
        setInputValue(password, "  secreto  ");
      });
      await enviar(rendered.container);

      expect(iniciarSesion).toHaveBeenCalledWith({
        email: "usuario@voleytrack.com",
        password: "  secreto  ",
      });
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("clears field errors on change and sets autocomplete on change-password inputs", async () => {
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      const current = getControlByLabel<HTMLInputElement>(rendered.container, "Contraseña Actual");
      const nueva = getControlByLabel<HTMLInputElement>(rendered.container, "Nueva Contraseña");
      const confirmacion = getControlByLabel<HTMLInputElement>(
        rendered.container,
        "Confirmar Nueva Contraseña",
      );

      expect(current.getAttribute("autocomplete")).toBe("current-password");
      expect(nueva.getAttribute("autocomplete")).toBe("new-password");
      expect(confirmacion.getAttribute("autocomplete")).toBe("new-password");

      await enviar(rendered.container);
      expect(announcedMessages(rendered.container)).toHaveLength(2);

      act(() => setInputValue(current, "temporal-1"));
      expect(announcedMessages(rendered.container)).toEqual([
        "La contraseña nueva debe tener al menos 8 caracteres",
      ]);
      expect(current.getAttribute("aria-invalid")).toBeNull();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("logs out and returns to login when cancelling a mandatory password change", async () => {
    vi.mocked(obtenerSesion).mockReturnValue({
      token: "jwt",
      rol: "PLANILLERO",
      debeCambiarPassword: true,
    });
    vi.mocked(cerrarSesion).mockResolvedValue(undefined);
    vi.mocked(navegarALogin).mockResolvedValue(undefined);
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      const cancelar = [...rendered.container.querySelectorAll("button")].find(
        (button) => button.textContent === "Cancelar",
      )!;
      await act(async () => {
        cancelar.click();
      });

      expect(cerrarSesion).toHaveBeenCalledTimes(1);
      expect(navegarALogin).toHaveBeenCalledTimes(1);
      expect(navegarSegunSesion).not.toHaveBeenCalled();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });

  it("returns to the role home without logging out when cancelling a voluntary password change", async () => {
    vi.mocked(obtenerSesion).mockReturnValue({
      token: "jwt",
      rol: "ADMIN",
      debeCambiarPassword: false,
    });
    vi.mocked(navegarSegunSesion).mockResolvedValue(undefined);
    const rendered = renderPage(<ChangePasswordPage />);

    try {
      const cancelar = [...rendered.container.querySelectorAll("button")].find(
        (button) => button.textContent === "Cancelar",
      )!;
      await act(async () => {
        cancelar.click();
      });

      expect(cerrarSesion).not.toHaveBeenCalled();
      expect(navegarSegunSesion).toHaveBeenCalledTimes(1);
      expect(navegarALogin).not.toHaveBeenCalled();
    } finally {
      act(() => rendered.root.unmount());
      rendered.container.remove();
    }
  });
});
