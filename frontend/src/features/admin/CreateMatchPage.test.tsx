/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOCA, RIVER, UPCN, equiposPrueba } from "../public/datosPrueba";
import { CreateMatchPage } from "./CreateMatchPage";

const routerMocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ activeOptions: _exactMarking, to, ...props }: { activeOptions?: unknown; to: string; children?: ReactNode } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;
    return <a {...props} href={to} />;
  },
  useLocation: () => ({ search: {} }),
  useNavigate: () => routerMocks.navigate,
}));

// El formulario envía el CrearPartidoDTO del backend; los equipos salen del
// catálogo real (activos).
const apiEquipos = vi.hoisted(() => ({
  useEquipos: vi.fn<(...args: any[]) => any>(),
}));
const apiPartidos = vi.hoisted(() => ({
  useCrearPartido: vi.fn<(...args: any[]) => any>(),
}));

vi.mock("../../api/equipos", () => apiEquipos);
vi.mock("../../api/partidos", () => apiPartidos);

function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function controlByLabel(container: HTMLElement, labelText: string): HTMLElement {
  const label = [...container.querySelectorAll("label")].find((candidate) => candidate.textContent === labelText);
  const controlId = label?.htmlFor;

  if (!controlId) throw new Error(`Missing control label: ${labelText}`);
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

describe("CreateMatchPage", () => {
  let mutar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    routerMocks.navigate.mockReset();
    mutar = vi.fn();
    apiEquipos.useEquipos.mockReturnValue({ data: equiposPrueba, isPending: false, error: null });
    apiPartidos.useCrearPartido.mockReturnValue({ mutate: mutar, isPending: false });
  });

  it("SSR renders the design's form card and its real fields", () => {
    const html = renderToStaticMarkup(<CreateMatchPage />);
    const text = visibleText(html);

    expect(text).toContain("Crear partido");
    expect(text).toContain("Datos del partido");
    expect(text).toContain("Estado automático: Programado");
    expect(text).toContain("Equipo local");
    expect(text).toContain("Equipo visitante");
    expect(text).toContain("Fecha");
    expect(text).toContain("Horario");
    // El único campo extra que el backend acepta y el diseño no declara.
    expect(text).toContain("Cantidad de sets");
    expect(text).toContain("Al mejor de 5");
    // El select de torneo no tiene dimensión real en el MVP.
    expect(text).not.toContain("Seleccionar torneo");
    expect(html).toContain("Cancelar");
  });

  it("keeps the design's unlock order for teams, date and time", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateMatchPage />));

      const local = controlByLabel(container, "Equipo local") as HTMLSelectElement;
      const visitante = controlByLabel(container, "Equipo visitante") as HTMLSelectElement;
      const fecha = controlByLabel(container, "Fecha") as HTMLInputElement;
      const horario = controlByLabel(container, "Horario") as HTMLInputElement;

      expect(fecha.disabled).toBe(true);
      expect(horario.disabled).toBe(true);

      act(() => setSelectValue(local, RIVER));
      act(() => setSelectValue(visitante, BOCA));
      expect(fecha.disabled).toBe(false);

      act(() => setInputValue(fecha, "2026-04-10"));
      expect(horario.disabled).toBe(false);

      // El resumen del diseño confirma la pareja antes de habilitar la agenda.
      const resumen = container.querySelector('[data-testid="selected-teams-summary"]')!;
      expect(resumen.hasAttribute("hidden")).toBe(false);
      expect(resumen.textContent).toContain("River Plate");
      expect(resumen.textContent).toContain("Boca Juniors");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("reports the required fields and the same-team rule when submitted", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateMatchPage />));
      const form = container.querySelector("form")!;

      act(() => form.requestSubmit());
      expect(container.textContent).toContain("Seleccioná el equipo local.");
      expect(container.textContent).toContain("Seleccioná el equipo visitante.");
      expect(container.textContent).toContain("Seleccioná la fecha del encuentro.");
      expect(mutar).not.toHaveBeenCalled();

      const local = controlByLabel(container, "Equipo local") as HTMLSelectElement;
      const visitante = controlByLabel(container, "Equipo visitante") as HTMLSelectElement;
      act(() => setSelectValue(local, RIVER));
      act(() => setSelectValue(visitante, RIVER));
      act(() => form.requestSubmit());
      expect(container.textContent).toContain("Un equipo no puede jugar contra sí mismo");
      expect(mutar).not.toHaveBeenCalled();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("submits the real DTO with the ISO local datetime and navigates to the list", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => root.render(<CreateMatchPage />));
      const form = container.querySelector("form")!;

      const local = controlByLabel(container, "Equipo local") as HTMLSelectElement;
      const visitante = controlByLabel(container, "Equipo visitante") as HTMLSelectElement;
      const fecha = controlByLabel(container, "Fecha") as HTMLInputElement;
      const horario = controlByLabel(container, "Horario") as HTMLInputElement;
      const cantSets = controlByLabel(container, "Cantidad de sets") as HTMLSelectElement;

      act(() => setSelectValue(local, RIVER));
      act(() => setSelectValue(visitante, UPCN));
      // Una fecha futura: el mínimo del diseño es hoy.
      const futuro = new Date();
      futuro.setDate(futuro.getDate() + 7);
      const fechaIso = [
        futuro.getFullYear(),
        String(futuro.getMonth() + 1).padStart(2, "0"),
        String(futuro.getDate()).padStart(2, "0"),
      ].join("-");
      act(() => setInputValue(fecha, fechaIso));
      act(() => setInputValue(horario, "20:30"));
      act(() => form.requestSubmit());

      expect(mutar).toHaveBeenCalledTimes(1);
      // LocalDateTime ISO sin zona y el valor por defecto del diseño (sin
      // elegir sets no se envía cantSets: el backend usa 5).
      expect(mutar).toHaveBeenCalledWith(
        { equipoLocalId: RIVER, equipoVisitanteId: UPCN, fechaHora: `${fechaIso}T20:30` },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );
      expect(cantSets.value).toBe("5");
      expect(routerMocks.navigate).not.toHaveBeenCalled();

      // El éxito navega al listado (el handler que la mutación invoca).
      const llamado = mutar.mock.calls[0][1];
      act(() => llamado.onSuccess());
      expect(routerMocks.navigate).toHaveBeenCalledWith({ to: "/admin/matches" });

      // La baja de cantSets a 3 se envía explícita.
      act(() => setSelectValue(cantSets, "3"));
      act(() => form.requestSubmit());
      expect(mutar).toHaveBeenLastCalledWith(
        { equipoLocalId: RIVER, equipoVisitanteId: UPCN, fechaHora: `${fechaIso}T20:30`, cantSets: 3 },
        expect.anything(),
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
