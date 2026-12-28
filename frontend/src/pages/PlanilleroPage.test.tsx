// @vitest-environment jsdom
import { act, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanilleroPage } from "./PlanilleroPage";

// El panel consume el listado real de partidos; la suite lo detiene con una
// proyección de prueba con los tres estados que trae el backend.
const datos = vi.hoisted(() => ({ partidos: [] as Record<string, unknown>[] }));

vi.mock("../api/partidos", () => ({
  usePartidos: () =>
    datos.partidos === undefined
      ? { data: undefined, isPending: true, error: null }
      : datos.partidos === null
        ? { data: undefined, isPending: false, error: new Error("Sin listado") }
        : { data: datos.partidos, isPending: false, error: null },
}));

const location = vi.hoisted(() => ({ search: {} as Record<string, unknown> }));

vi.mock("@tanstack/react-router", () => ({
  // Las filas y las acciones son enlaces: el doble resuelve el `search` del
  // destino en una cadena de consulta y cancela el click para que jsdom no
  // navegue de verdad.
  Link: ({
    activeOptions: _exactMarking,
    children,
    search,
    to,
    ...props
  }: {
    activeOptions?: unknown;
    children?: ReactNode;
    search?: Record<string, unknown>;
    to: string;
  } & ComponentPropsWithoutRef<"a">) => {
    void _exactMarking;

    const query = new URLSearchParams(
      Object.entries(search ?? {}).map(([key, value]) => [key, String(value)]),
    ).toString();

    return (
      <a {...props} href={query ? `${to}?${query}` : to} onClick={(event) => event.preventDefault()}>
        {children}
      </a>
    );
  },
  useLocation: () => ({ search: location.search }),
}));

const partidoProgramado = {
  id: "p-programado",
  equipoLocalId: "e1",
  equipoLocalNombre: "Rosario Central Vóley",
  equipoVisitanteId: "e2",
  equipoVisitanteNombre: "Club Atlético San Jorge",
  fechaHora: "2026-03-15T20:30:00",
  estado: "PROGRAMADO",
};

const partidoEnCurso = {
  id: "p-en-curso",
  equipoLocalId: "e3",
  equipoLocalNombre: "Banco Nación",
  equipoVisitanteId: "e4",
  equipoVisitanteNombre: "Vélez Vóley",
  fechaHora: "2026-03-14T19:00:00",
  estado: "EN_CURSO",
};

const partidoFinalizado = {
  id: "p-finalizado",
  equipoLocalId: "e5",
  equipoLocalNombre: "Estudiantes",
  equipoVisitanteId: "e6",
  equipoVisitanteNombre: "River Plate",
  fechaHora: "2026-03-10T21:00:00",
  estado: "FINALIZADO",
};

function fechaDe(partido: { fechaHora: string }): string {
  const fecha = new Date(partido.fechaHora);
  const dos = (valor: number) => String(valor).padStart(2, "0");
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)} · ${dos(fecha.getHours())}:${dos(
    fecha.getMinutes(),
  )}`;
}

function renderPage() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PlanilleroPage />));
  return { container, root };
}

describe("PlanilleroPage", () => {
  beforeEach(() => {
    location.search = {};
    datos.partidos = [partidoProgramado, partidoEnCurso, partidoFinalizado];
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("muestra el estado de carga mientras llega el listado", () => {
    datos.partidos = undefined as unknown as Record<string, unknown>[];
    const html = renderToStaticMarkup(<PlanilleroPage />);

    expect(html).toContain("Partidos asignados");
    expect(html).toContain("Cargando contenido");
  });

  it("muestra el estado de error con el mensaje del servicio", () => {
    datos.partidos = null as unknown as Record<string, unknown>[];
    const html = renderToStaticMarkup(<PlanilleroPage />);

    expect(html).toContain("No pudimos mostrar esta información");
    expect(html).toContain("Sin listado");
  });

  it("cambia el listado por el estado vacío del diseño cuando no hay partidos", () => {
    datos.partidos = [];
    const html = renderToStaticMarkup(<PlanilleroPage />);

    expect(html).toContain("No hay partidos creados");
    expect(html).toContain("Los partidos creados por administración aparecerán aquí.");
    expect(html).toContain('role="status"');
    expect(html).not.toContain('aria-label="Partidos asignados"');
    expect(html).not.toContain("<ul");
  });

  it("lista los partidos reales con su estado, fecha y destino por estado", () => {
    const { container, root } = renderPage();
    try {
      const list = container.querySelector('ul[aria-label="Partidos asignados"]');
      expect(list).not.toBeNull();
      // En curso primero, después lo programado, al final lo cerrado.
      expect(list?.querySelectorAll(":scope > li")).toHaveLength(3);

      const filaProgramado = container.querySelector(`a[data-match-id="${partidoProgramado.id}"]`);
      expect(filaProgramado?.getAttribute("href")).toBe(
        `/planillero?partido=${partidoProgramado.id}`,
      );
      expect(filaProgramado?.querySelector("h2")?.textContent).toBe(
        `${partidoProgramado.equipoLocalNombre} vs ${partidoProgramado.equipoVisitanteNombre}`,
      );
      expect(filaProgramado?.textContent).toContain(
        `Programado · ${fechaDe(partidoProgramado)}`,
      );
      expect(filaProgramado?.querySelector('[data-status="programado"]')).not.toBeNull();

      const filaEnCurso = container.querySelector(`a[data-match-id="${partidoEnCurso.id}"]`);
      expect(filaEnCurso?.getAttribute("href")).toBe(
        `/admin/matches/${partidoEnCurso.id}/scoring`,
      );
      expect(filaEnCurso?.querySelector('[data-status="envivo"]')).not.toBeNull();

      const filaFinalizado = container.querySelector(`a[data-match-id="${partidoFinalizado.id}"]`);
      expect(filaFinalizado?.getAttribute("href")).toBe(
        `/admin/matches/${partidoFinalizado.id}/summary`,
      );
      expect(filaFinalizado?.querySelector('[data-status="finalizado"]')).not.toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("presenta el partido programado elegido y lleva a la preparación real", () => {
    location.search = { partido: partidoProgramado.id };
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("Preparación del partido");
      expect(container.textContent).toContain("Setup");
      expect(container.textContent).toContain(fechaDe(partidoProgramado));
      expect(container.querySelector('a[href="/planillero"]')?.textContent).toContain(
        "Volver a partidos",
      );

      expect(container.textContent).toContain("Partido seleccionado");
      expect(container.textContent).toContain("Estado: Programado");

      const teams = container.querySelectorAll('[data-testid="planillero-setup-team"]');
      expect(teams).toHaveLength(2);
      expect(teams[0]?.textContent).toBe(partidoProgramado.equipoLocalNombre);
      expect(teams[1]?.textContent).toBe(partidoProgramado.equipoVisitanteNombre);
      expect(container.querySelector('[data-testid="planillero-setup-versus"]')?.textContent).toBe(
        "contra",
      );

      expect(
        container.querySelector('[data-testid="planillero-start-match"]')?.getAttribute("href"),
      ).toBe(`/admin/matches/setup?partido=${partidoProgramado.id}`);

      // El listado no se muestra a la vez que la vista de preparación.
      expect(container.textContent).not.toContain("Partidos asignados");
      expect(container.querySelector('ul[aria-label="Partidos asignados"]')).toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("ofrece la planilla en curso y el resumen según el estado del partido elegido", () => {
    location.search = { partido: partidoEnCurso.id };
    const html = renderToStaticMarkup(<PlanilleroPage />);
    expect(html).toContain("Estado: En curso");
    expect(
      html.includes(`href="/admin/matches/${partidoEnCurso.id}/scoring"`),
    ).toBe(true);
    expect(html).toContain("Abrir planilla");

    location.search = { partido: partidoFinalizado.id };
    const htmlCerrado = renderToStaticMarkup(<PlanilleroPage />);
    expect(htmlCerrado).toContain("Estado: Finalizado");
    expect(htmlCerrado).toContain(`href="/admin/matches/${partidoFinalizado.id}/summary"`);
    expect(htmlCerrado).toContain("Ver resumen");
  });

  it("mueve el foco al título de la vista de preparación, como pide el diseño", () => {
    location.search = { partido: partidoProgramado.id };
    const { container, root } = renderPage();
    try {
      const heading = container.querySelector("h1");

      expect(heading?.textContent).toBe("Setup");
      expect(heading?.getAttribute("tabindex")).toBe("-1");
      expect(document.activeElement).toBe(heading);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("devuelve el foco a la fila elegida al volver al listado", () => {
    location.search = { partido: partidoProgramado.id };
    const { container, root } = renderPage();

    try {
      expect(document.activeElement).toBe(container.querySelector("h1"));

      location.search = {};
      act(() => root.render(<PlanilleroPage />));

      expect(document.activeElement).toBe(
        container.querySelector(`a[data-match-id="${partidoProgramado.id}"]`),
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
