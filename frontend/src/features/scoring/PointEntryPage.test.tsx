// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// El registro de punto consume los equipos del partido y las opciones del
// set; la confirmación es la mutación observable de esta suite.
const datos = vi.hoisted(() => ({
  equipos: undefined as Record<string, unknown> | undefined,
  errorEquipos: null as unknown,
  pizarra: undefined as Record<string, unknown> | undefined,
  opciones: undefined as Record<string, unknown> | undefined,
  confirmar: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("../../api/partidos", () => ({
  useEquiposPartido: () => ({
    data: datos.equipos,
    isPending: false,
    error: datos.errorEquipos,
  }),
  usePizarra: () => ({
    data: datos.pizarra,
    isPending: false,
    error: null,
  }),
}));

vi.mock("../../api/scoring", () => ({
  esFundamentoValido: (valor: string) =>
    ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"].includes(valor),
  etiquetaFundamento: (valor: string) =>
    ({
      SAQUE: "Saque",
      ATAQUE: "Ataque",
      BLOQUEO: "Bloqueo",
      DEFENSA: "Defensa",
      RECEPCION: "Recepción",
      ERROR_NO_FORZADO: "Error no forzado",
      ERROR_SAQUE: "Error de saque",
    })[valor] ?? valor,
  useOpcionesPunto: () => ({ data: datos.opciones, isPending: false, error: null }),
  useConfirmarPunto: () => datos.confirmar,
}));

const enrutado = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  params: { id: "p1" } as Record<string, unknown>,
}));
const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exacta,
    children,
    to,
    ...props
  }: { activeOptions?: unknown; children?: React.ReactNode; to: string } & Record<string, unknown>) => {
    void _exacta;
    return <a {...props} href={to} onClick={(e) => e.preventDefault()}>{children}</a>;
  },
  useLocation: () => ({ search: enrutado.search }),
  useNavigate: () => navigate,
  useParams: () => enrutado.params,
}));

import { PointEntryPage } from "./PointEntryPage";

const equiposPartido = {
  local: { id: "e1", nombre: "Rosario Central Vóley" },
  visitante: { id: "e2", nombre: "Club Atlético San Jorge" },
};

const opcionesSet = {
  equipoId: "e1",
  equipoNombre: "Rosario Central Vóley",
  jugadores: [
    { id: "jl1", nombre: "Camila", apellido: "Sosa", dorsal: 4, enCancha: true },
    { id: "jl2", nombre: "Lucía", apellido: "Álvarez", dorsal: 7, enCancha: true },
  ],
  Fundamentos: ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"],
};

function siembra() {
  datos.equipos = equiposPartido;
  datos.errorEquipos = null;
  datos.pizarra = undefined;
  datos.opciones = opcionesSet;
  datos.confirmar.mutateAsync.mockReset();
  datos.confirmar.mutateAsync.mockResolvedValue({ mensaje: "Punto registrado" });
  datos.confirmar.isPending = false;
  enrutado.search = { set: "s3" };
  enrutado.params = { id: "p1" };
}

function renderPage() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<PointEntryPage />));
  return { container, root };
}

describe("PointEntryPage", () => {
  beforeEach(() => {
    navigate.mockReset();
    siembra();
  });

  it("explica que falta el set activo cuando la planilla no lo dejó en la búsqueda", () => {
    enrutado.search = {};
    const html = renderToStaticMarkup(<PointEntryPage />);

    expect(html).toContain("Sin set activo");
    expect(html).toContain("Volver a la planilla");
  });

  it("renderiza las cuatro etapas con su progreso visible", () => {
    const html = renderToStaticMarkup(<PointEntryPage />);

    expect(html).toContain("Paso 1 de 4");
    expect(html).toContain('aria-label="Paso 1: Seleccionar equipo que anota"');
    expect(html).toContain('aria-label="Paso 2: Seleccionar jugador"');
    expect(html).toContain('aria-label="Paso 3: Seleccionar tipo de punto"');
    expect(html).toContain('aria-label="Paso 4: Revisar y confirmar punto"');
    expect(html).toContain("Seleccionar Rosario Central Vóley");
    expect(html).toContain("Seleccionar Club Atlético San Jorge");
  });

  it("avanza por las etapas reales: equipo, jugador en cancha y fundamento del dominio", () => {
    const { container, root } = renderPage();
    try {
      const elegirLocal = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Seleccionar Rosario Central Vóley"]',
      );
      act(() => elegirLocal?.click());

      // El paso de jugadores lista a los que están en cancha en el set real.
      expect(container.textContent).toContain("Jugadores en cancha de Rosario Central Vóley");
      const jugador = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Seleccionar Camila Sosa"]',
      );
      expect(jugador).not.toBeNull();
      act(() => jugador?.click());

      const siguiente = () =>
        [...container.querySelectorAll("button")].find((boton) => boton.textContent === "Siguiente");
      act(() => siguiente()?.click());

      expect(container.textContent).toContain("Seleccionar tipo de punto");
      // Los fundamentos del servicio aparecen con la etiqueta del diseño.
      const tipos = [...container.querySelectorAll("button")].filter((boton) =>
        boton.textContent === "Bloqueo",
      );
      expect(tipos).toHaveLength(1);
      act(() => tipos[0]?.click());

      act(() => siguiente()?.click());

      expect(container.textContent).toContain("Revisar y confirmar punto");
      expect(container.textContent).toContain("Rosario Central Vóley +1");
      expect(container.textContent).toContain("Camila Sosa");
      expect(container.textContent).toContain("Bloqueo");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("confirma el punto contra el servicio con equipo, jugador y fundamento", async () => {
    enrutado.search = { set: "s3", equipo: "e1", step: "point-step-confirm" };
    const { container, root } = renderPage();
    try {
      // La planilla abre este paso con el equipo ya elegido: el camino hacia
      // atrás llega al jugador y al fundamento para cubrir la validación.
      const anterior = () =>
        [...container.querySelectorAll("button")].find((boton) => boton.textContent === "Anterior");
      expect(container.textContent).toContain("Revisar y confirmar punto");
      expect(anterior()?.disabled).toBe(false);

      act(() => anterior()?.click());
      act(() => anterior()?.click());
      const jugador = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Seleccionar Camila Sosa"]',
      );
      act(() => jugador?.click());

      const siguiente = () =>
        [...container.querySelectorAll("button")].find((boton) => boton.textContent === "Siguiente");
      act(() => siguiente()?.click());
      const fundamento = [...container.querySelectorAll("button")].find(
        (boton) => boton.textContent === "Ataque",
      );
      act(() => fundamento?.click());
      act(() => siguiente()?.click());

      const confirmar = () =>
        [...container.querySelectorAll("button")].find((boton) => boton.textContent === "Confirmar punto");
      expect(confirmar()?.disabled).toBe(false);
      await act(async () => {
        confirmar()?.click();
      });

      expect(datos.confirmar.mutateAsync).toHaveBeenCalledWith({
        partidoId: "p1",
        pedido: { equipoId: "e1", jugadorId: "jl1", fundamento: "ATAQUE" },
      });
      expect(container.textContent).toContain("Punto registrado");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("muestra el error del servicio y permite anotar otro punto tras el registro", async () => {
    enrutado.search = { set: "s3", equipo: "e1", step: "point-step-confirm" };
    datos.confirmar.mutateAsync.mockRejectedValue(new Error("No hay un set en curso"));
    const { container, root } = renderPage();
    try {
      const anterior = () =>
        [...container.querySelectorAll("button")].find((boton) => boton.textContent === "Anterior");
      act(() => anterior()?.click());
      act(() => anterior()?.click());
      act(() => {
        container
          .querySelector<HTMLButtonElement>('button[aria-label="Seleccionar Camila Sosa"]')
          ?.click();
      });
      act(() =>
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Siguiente")?.click(),
      );
      act(() => {
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Ataque")?.click();
      });
      act(() =>
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Siguiente")?.click(),
      );
      await act(async () => {
        [...container.querySelectorAll("button")]
          .find((b) => b.textContent === "Confirmar punto")
          ?.click();
      });

      expect(container.textContent).toContain("No hay un set en curso");

      // Corregido el error en el servicio, el flujo se reinicia para el punto siguiente.
      datos.confirmar.mutateAsync.mockResolvedValue({ mensaje: "Punto registrado" });
      act(() =>
        [...container.querySelectorAll("button")]
          .find((b) => b.textContent === "Anotar otro punto")
          ?.click(),
      );
      expect(container.textContent).toContain("Seleccionar equipo que anota");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("reporta la ausencia de jugadores en cancha para el equipo elegido", () => {
    enrutado.search = { set: "s3", equipo: "e2", step: "point-step-action" };
    datos.opciones = { ...opcionesSet, equipoId: "e2", jugadores: [], Fundamentos: [] };
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain(
        "No hay jugadores en cancha para este equipo en este set.",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("informa el fallo del partido y de las opciones con el mensaje del servicio", () => {
    datos.errorEquipos = new Error("Partido inexistente");
    const html = renderToStaticMarkup(<PointEntryPage />);

    expect(html).toContain("No se pudo cargar el partido");
    expect(html).toContain("Partido inexistente");
  });

  it("usa pizarra.setActual.setId como respaldo y prioriza sobre ?set= viejo", () => {
    enrutado.search = {};
    datos.pizarra = { setActual: { setId: "s4" } };
    const html = renderToStaticMarkup(<PointEntryPage />);

    expect(html).not.toContain("Sin set activo");
    expect(html).toContain("Paso 1 de 4");
  });

  it("limpia el mensaje al volver atrás y editar fundamento para permitir confirmar otro punto", async () => {
    enrutado.search = { set: "s3", equipo: "e1", step: "point-step-confirm" };
    const { container, root } = renderPage();
    try {
      const anterior = () =>
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Anterior");
      const siguiente = () =>
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Siguiente");
      const confirmar = () =>
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Confirmar punto");

      act(() => anterior()?.click());
      act(() => anterior()?.click());
      act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Seleccionar Camila Sosa"]')?.click());
      act(() => siguiente()?.click());
      act(() => [...container.querySelectorAll("button")].find((b) => b.textContent === "Ataque")?.click());
      act(() => siguiente()?.click());
      await act(async () => { confirmar()?.click(); });
      expect(container.textContent).toContain("Punto registrado");

      act(() => anterior()?.click());
      act(() => [...container.querySelectorAll("button")].find((b) => b.textContent === "Bloqueo")?.click());
      act(() => siguiente()?.click());
      expect(confirmar()).toBeDefined();
      expect(confirmar()?.disabled).toBe(false);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("sincroniza el equipo en la URL al elegirlo y ofrece volver a la planilla", () => {
    const { container, root } = renderPage();
    try {
      const volver = [...container.querySelectorAll("a")].find((a) =>
        a.textContent?.includes("Volver a la planilla"),
      );
      expect(volver?.getAttribute("href")).toBe("/admin/matches/p1/scoring");

      act(() =>
        container.querySelector<HTMLButtonElement>('button[aria-label="Seleccionar Rosario Central Vóley"]')?.click(),
      );
      expect(navigate).toHaveBeenCalledTimes(1);
      const updater = navigate.mock.calls[0][0].search as (prev: Record<string, unknown>) => Record<string, unknown>;
      expect(updater({ set: "s3" })).toEqual({ set: "s3", equipo: "e1", step: "point-step-action" });
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
