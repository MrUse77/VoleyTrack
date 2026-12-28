// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MiembroPlantelDTO } from "../../api/equipos";

// La preparación consume las consultas y escrituras de la capa de datos; la
// suite las detiene con dobles de consulta y mutaciones observables.
const dobles = vi.hoisted(() => {
  const mutacion = () => ({ mutateAsync: vi.fn(), isPending: false });
  return {
    mutaciones: {
      crearSet: mutacion(),
      guardarAlineacion: mutacion(),
      seleccionarSaque: mutacion(),
      iniciarPartido: mutacion(),
    },
  };
});

const datos = vi.hoisted(() => ({
  partido: undefined as Record<string, unknown> | undefined,
  inicio: undefined as Record<string, unknown> | undefined,
  pizarra: undefined as Record<string, unknown> | undefined,
  errorPartido: null as unknown,
  planteles: new Map<string, Record<string, unknown>[]>() as Map<string, Record<string, unknown>[]>,
}));

vi.mock("../../api/partidos", () => ({
  usePartido: () => ({ data: datos.partido, isPending: false, error: datos.errorPartido }),
  useInicioPartido: () => ({ data: datos.inicio, isPending: false, error: null }),
  usePizarra: () => ({ data: datos.pizarra, isPending: false, error: null }),
}));

vi.mock("../../api/equipos", () => ({
  etiquetaPosicion: (posicion: string) =>
    ({
      ARMADOR: "Armador",
      PUNTA_RECEPTOR: "Punta receptor",
      OPUESTO: "Opuesto",
      CENTRAL: "Central",
      LIBERO: "Líbero",
    })[posicion] ?? posicion,
  usePlanteles: (equipoIds: string[]) =>
    equipoIds.map((equipoId) => ({
      data: datos.planteles.get(equipoId) ?? [],
      isPending: false,
      error: null,
    })),
}));

vi.mock("../../api/scoring", () => ({
  POSICIONES_CANCHA: [4, 3, 2, 5, 6, 1].map((valor) => ({
    value: valor,
    label: `Posición ${valor}`,
    descripcion: "",
  })),
  etiquetaPosicionCancha: (posicion: number) => `Posición ${posicion}`,
  useCrearSet: () => dobles.mutaciones.crearSet,
  useGuardarAlineacion: () => dobles.mutaciones.guardarAlineacion,
  useSeleccionarSaqueInicial: () => dobles.mutaciones.seleccionarSaque,
  useIniciarPartido: () => dobles.mutaciones.iniciarPartido,
}));

const enrutado = vi.hoisted(() => ({ search: {} as Record<string, unknown> }));
const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exacta,
    children,
    to,
    ...props
  }: { activeOptions?: unknown; children?: React.ReactNode; to: string } & Record<string, unknown>) => {
    void _exacta;
    return <a {...props} href={to}>{children}</a>;
  },
  useLocation: () => ({ search: enrutado.search }),
  useNavigate: () => navigate,
}));

import { MatchSetupPage } from "./MatchSetupPage";

const miembro = (id: string, nombre: string, apellido: string, dorsal: number, posicion: string): MiembroPlantelDTO => ({
  id,
  nombre,
  apellido,
  fechaNacimiento: "1999-01-01",
  posicion,
  dorsal,
  activo: true,
});

const plantelLocal: MiembroPlantelDTO[] = [
  miembro("jl1", "Camila", "Sosa", 4, "ARMADOR"),
  miembro("jl2", "Lucía", "Álvarez", 7, "CENTRAL"),
  miembro("jl3", "Rocío", "Márquez", 9, "LIBERO"),
  miembro("jl4", "Marta", "Ruiz", 11, "OPUESTO"),
  miembro("jl5", "Elena", "Díaz", 13, "PUNTA_RECEPTOR"),
  miembro("jl6", "Vera", "Paz", 15, "CENTRAL"),
];

const plantelVisitante: MiembroPlantelDTO[] = [
  miembro("jv1", "Iara", "Molina", 2, "ARMADOR"),
  miembro("jv2", "Nadia", "Ríos", 5, "OPUESTO"),
  miembro("jv3", "Bruna", "Ferreyra", 8, "CENTRAL"),
  miembro("jv4", "Malena", "Ortiz", 10, "PUNTA_RECEPTOR"),
  miembro("jv5", "Sofía", "Cabral", 12, "CENTRAL"),
  miembro("jv6", "Agus", "Peralta", 14, "LIBERO"),
];

function siembra(estado = "PROGRAMADO") {
  datos.partido = {
    id: "p1",
    equipoLocalId: "e1",
    equipoLocalNombre: "Rosario Central Vóley",
    equipoVisitanteId: "e2",
    equipoVisitanteNombre: "Club Atlético San Jorge",
    estado,
  };
  datos.inicio = { cantSets: 5, setsParaGanar: 3, estado };
  datos.pizarra = { estadoSet: null };
  datos.errorPartido = null;
  datos.planteles = new Map([
    ["e1", plantelLocal],
    ["e2", plantelVisitante],
  ]);
}

function renderPage() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<MatchSetupPage />));
  return { container, root };
}

function asignarJugador(
  container: HTMLElement,
  equipoId: string,
  posicion: number,
  jugadorId: string,
) {
  const botonPosicion = container.querySelector<HTMLButtonElement>(
    `[data-testid="setup-position-${equipoId}-${posicion}"]`,
  );
  act(() => botonPosicion?.click());

  const botonJugador = container.querySelector<HTMLButtonElement>(
    `[data-player-id="${jugadorId}"]`,
  );
  act(() => botonJugador?.click());
}

const POSICIONES = [4, 3, 2, 5, 6, 1];

function completarAlineacion(container: HTMLElement, equipoId: string, plantel: MiembroPlantelDTO[]) {
  POSICIONES.forEach((posicion, indice) => {
    asignarJugador(container, equipoId, posicion, plantel[indice].id);
  });
}

describe("MatchSetupPage", () => {
  beforeEach(() => {
    enrutado.search = { partido: "p1" };
    navigate.mockReset();
    for (const mutacion of Object.values(dobles.mutaciones)) {
      mutacion.mutateAsync.mockReset();
      mutacion.mutateAsync.mockResolvedValue({});
      mutacion.isPending = false;
    }
    siembra();
  });

  it("pide elegir un partido desde el panel cuando la búsqueda no trae uno", () => {
    enrutado.search = {};
    const html = renderToStaticMarkup(<MatchSetupPage />);

    expect(html).toContain("Sin partido seleccionado");
    expect(html).toContain("Ir al panel de planillero");
  });

  it("muestra el contexto real del partido con su configuración de sets", () => {
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("Preparación del partido");
      expect(container.textContent).toContain("Rosario Central Vóley vs Club Atlético San Jorge");
      expect(container.textContent).toContain("al mejor de 5 sets");
      expect(container.textContent).toContain("Se gana con 3 sets de 5.");
      expect(container.textContent).toContain("Programado");

      // Sin set creado todavía: el alta de set es el primer paso.
      expect(container.querySelector('[data-testid="setup-crear-set"]')).not.toBeNull();
      for (const posicion of POSICIONES) {
        expect(
          container.querySelector(`[data-testid="setup-position-e1-${posicion}"]`),
        ).not.toBeNull();
      }
      // La vista previa de rotaciones del diseño sigue en pantalla.
      expect(container.querySelector('[data-testid="rotation-court"]')).not.toBeNull();
      expect(container.querySelector('[data-testid="court-net"]')).not.toBeNull();
      expect(container.querySelector('[data-testid="court-half-e1"]')).not.toBeNull();
      expect(container.querySelector('[data-testid="court-position-e2-1"]')).not.toBeNull();

      // Las acciones posteriores están deshabilitadas sin set.
      const iniciar = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Iniciar partido"]',
      );
      expect(iniciar?.disabled).toBe(true);
      const guardar = container.querySelector<HTMLButtonElement>(
        '[data-testid="setup-guardar-alineacion-e1"]',
      );
      expect(guardar?.disabled).toBe(true);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("crea el set contra el servicio y deja su identificador en la búsqueda", async () => {
    dobles.mutaciones.crearSet.mutateAsync.mockResolvedValue({
      setId: "s1",
      numeroSet: 1,
      esTieBreak: false,
      limitePuntos: 25,
    });

    const { container, root } = renderPage();
    try {
      const crear = container.querySelector<HTMLButtonElement>('[data-testid="setup-crear-set"]');
      await act(async () => {
        crear?.click();
      });

      expect(dobles.mutaciones.crearSet.mutateAsync).toHaveBeenCalledWith({ partidoId: "p1" });
      expect(container.textContent).toContain("Set 1 creado con límite de 25 puntos.");
      expect(navigate).toHaveBeenCalledTimes(1);

      // Con el set creado el alta desaparece y aparece la marca "Set listo".
      expect(container.querySelector('[data-testid="setup-crear-set"]')).toBeNull();
      expect(container.textContent).toContain("Set listo");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("muestra el error del servicio cuando el alta de set falla", async () => {
    dobles.mutaciones.crearSet.mutateAsync.mockRejectedValue(new Error("El partido ya está finalizado"));

    const { container, root } = renderPage();
    try {
      const crear = container.querySelector<HTMLButtonElement>('[data-testid="setup-crear-set"]');
      await act(async () => {
        crear?.click();
      });

      expect(container.querySelector("#setup-actions-status")?.textContent).toContain(
        "El partido ya está finalizado",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("asigna titulares reales del plantel sin repetir jugadores y guarda la alineación", async () => {
    enrutado.search = { partido: "p1", set: "s1" };
    dobles.mutaciones.guardarAlineacion.mutateAsync.mockResolvedValue({});

    const { container, root } = renderPage();
    try {
      completarAlineacion(container, "e1", plantelLocal);

      // La alineación completa habilita el guardado.
      const guardar = container.querySelector<HTMLButtonElement>(
        '[data-testid="setup-guardar-alineacion-e1"]',
      );
      expect(guardar?.disabled).toBe(false);
      await act(async () => {
        guardar?.click();
      });

      expect(dobles.mutaciones.guardarAlineacion.mutateAsync).toHaveBeenCalledWith({
        partidoId: "p1",
        setId: "s1",
        equipoId: "e1",
        titulares: POSICIONES.map((posicion, indice) => ({
          jugadorId: plantelLocal[indice].id,
          posicionEnCancha: posicion,
        })),
      });
      expect(container.textContent).toContain("Alineación guardada.");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("bloquea al jugador ya asignado en otra posición y permite quitar la asignación", () => {
    enrutado.search = { partido: "p1", set: "s1" };
    const { container, root } = renderPage();
    try {
      asignarJugador(container, "e1", 4, "jl1");

      const posicion3 = container.querySelector<HTMLButtonElement>(
        '[data-testid="setup-position-e1-3"]',
      );
      act(() => posicion3?.click());

      const repetido = container.querySelector<HTMLButtonElement>('[data-player-id="jl1"]');
      expect(repetido?.disabled).toBe(true);
      expect(repetido?.textContent).toContain("Ya asignada a posición 4");

      act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Close modal"]')?.click());

      const posicion4 = container.querySelector<HTMLButtonElement>(
        '[data-testid="setup-position-e1-4"]',
      );
      act(() => posicion4?.click());
      const actual = container.querySelector<HTMLButtonElement>('[data-player-id="jl1"]');
      expect(actual?.getAttribute("aria-pressed")).toBe("true");

      const quitar = [...container.querySelectorAll("button")].find(
        (boton) => boton.textContent === "Quitar asignación",
      );
      expect(quitar?.disabled).toBe(false);
      act(() => quitar?.click());

      // El hueco vuelve a estar libre: la asignación de la posición 4 se quitó.
      expect(container.textContent).toContain("0 de 6 posiciones asignadas");
      expect(container.querySelector('[data-testid="setup-position-e1-4"]')?.textContent).toContain(
        "Seleccionar",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("registra el saque inicial del equipo elegido", async () => {
    enrutado.search = { partido: "p1", set: "s1" };
    const { container, root } = renderPage();
    try {
      const saqueLocal = container.querySelector<HTMLButtonElement>(
        '[aria-label="Saque inicial de Rosario Central Vóley"]',
      );
      expect(saqueLocal?.disabled).toBe(false);
      act(() => saqueLocal?.click());

      const registrar = container.querySelector<HTMLButtonElement>(
        '[data-testid="setup-registrar-saque"]',
      );
      expect(registrar?.disabled).toBe(false);
      await act(async () => {
        registrar?.click();
      });

      expect(dobles.mutaciones.seleccionarSaque.mutateAsync).toHaveBeenCalledWith({
        partidoId: "p1",
        setId: "s1",
        equipoId: "e1",
      });
      expect(container.textContent).toContain("Saque registrado");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("recorre el camino completo y abre la planilla con el set activo", async () => {
    enrutado.search = { partido: "p1", set: "s1" };
    dobles.mutaciones.iniciarPartido.mutateAsync.mockResolvedValue({
      mensaje: "Partido iniciado correctamente",
    });

    const { container, root } = renderPage();
    try {
      const iniciar = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Iniciar partido"]',
      );
      // Sin alineaciones guardadas y sin saque, el inicio sigue bloqueado.
      expect(iniciar?.disabled).toBe(true);

      completarAlineacion(container, "e1", plantelLocal);
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>('[data-testid="setup-guardar-alineacion-e1"]')
          ?.click();
      });
      completarAlineacion(container, "e2", plantelVisitante);
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>('[data-testid="setup-guardar-alineacion-e2"]')
          ?.click();
      });

      act(() => {
        container
          .querySelector<HTMLButtonElement>('[aria-label="Saque inicial de Rosario Central Vóley"]')
          ?.click();
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="setup-registrar-saque"]')?.click();
      });

      const iniciarListo = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Iniciar partido"]',
      );
      expect(iniciarListo?.disabled).toBe(false);
      await act(async () => {
        iniciarListo?.click();
      });

      expect(dobles.mutaciones.iniciarPartido.mutateAsync).toHaveBeenCalledWith({
        partidoId: "p1",
        setId: "s1",
      });
      expect(navigate).toHaveBeenCalledWith({
        to: "/admin/matches/p1/scoring",
        search: { set: "s1" },
      });
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("ofrece iniciar el set siguiente en un partido en curso", () => {
    siembra("EN_CURSO");
    datos.pizarra = { estadoSet: "FINALIZADO" };
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("En curso");
      expect(
        container.querySelector('button[aria-label="Iniciar siguiente set"]'),
      ).not.toBeNull();
      expect(container.textContent).toContain("Creá el set siguiente para continuar la anotación.");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("manda un set en curso a la planilla y un partido finalizado al resumen", () => {
    siembra("EN_CURSO");
    datos.pizarra = { estadoSet: "EN_CURSO" };
    const html = renderToStaticMarkup(<MatchSetupPage />);
    expect(html).toContain("Set en curso");
    expect(html).toContain("Abrir planilla");

    siembra("FINALIZADO");
    const htmlCerrado = renderToStaticMarkup(<MatchSetupPage />);
    expect(htmlCerrado).toContain("Partido finalizado");
    expect(htmlCerrado).toContain("Ver resumen");
  });

  it("resetea el saque guardado al quitar una asignación y avisa tras recargar con ?set=", async () => {
    enrutado.search = { partido: "p1", set: "s1" };
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("si recargaste la página");

      completarAlineacion(container, "e1", plantelLocal);
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="setup-guardar-alineacion-e1"]')?.click();
      });
      completarAlineacion(container, "e2", plantelVisitante);
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="setup-guardar-alineacion-e2"]')?.click();
      });
      act(() => {
        container.querySelector<HTMLButtonElement>('[aria-label="Saque inicial de Rosario Central Vóley"]')?.click();
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="setup-registrar-saque"]')?.click();
      });
      expect(container.querySelector<HTMLButtonElement>('button[aria-label="Iniciar partido"]')?.disabled).toBe(false);

      act(() => {
        container.querySelector<HTMLButtonElement>('[data-testid="setup-position-e1-4"]')?.click();
      });
      act(() => {
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Quitar asignación")?.click();
      });
      expect(container.querySelector<HTMLButtonElement>('[data-testid="setup-registrar-saque"]')?.textContent).toBe(
        "Registrar saque inicial",
      );
      expect(container.querySelector<HTMLButtonElement>('button[aria-label="Iniciar partido"]')?.disabled).toBe(true);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
