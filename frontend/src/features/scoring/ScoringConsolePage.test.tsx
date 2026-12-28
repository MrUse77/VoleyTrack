// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// La planilla consume el cuadro en vivo de la pizarra y las escrituras de
// anotación; la suite detiene ambas con dobles observables.
const datos = vi.hoisted(() => ({
  enVivo: {
    pizarra: null as Record<string, unknown> | null,
    estadoConexion: "en_vivo",
    ultimoEvento: null,
  },
  opciones: new Map<string, Record<string, unknown>>() as Map<string, Record<string, unknown>>,
  plantel: new Map<string, Record<string, unknown>[]>() as Map<string, Record<string, unknown>[]>,
  sustitucion: { mutateAsync: vi.fn(), isPending: false },
  usePlantelSpy: vi.fn(),
}));

vi.mock("../../api/pizarra", () => ({
  usePizarraEnVivo: () => datos.enVivo,
}));

vi.mock("../../api/scoring", () => ({
  useOpcionesPunto: (setId: string, equipoId: string) => ({
    data: datos.opciones.get(`${setId}-${equipoId}`),
    isPending: false,
    error: null,
  }),
  useRegistrarSustitucion: () => datos.sustitucion,
}));

vi.mock("../../api/equipos", () => ({
  usePlantel: (equipoId: string | undefined) => {
    datos.usePlantelSpy(equipoId);
    return {
      data: equipoId ? datos.plantel.get(equipoId) ?? [] : [],
      isPending: false,
      error: null,
    };
  },
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", CENTRAL: "Central", LIBERO: "Líbero", OPUESTO: "Opuesto" })[posicion] ??
    posicion,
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
    const search = props.search as Record<string, unknown> | undefined;
    const query = search
      ? new URLSearchParams(Object.entries(search).map(([k, v]) => [k, String(v)])).toString()
      : "";
    return (
      <a {...props} href={query ? `${to}?${query}` : to} onClick={(e) => e.preventDefault()}>
        {children}
      </a>
    );
  },
  useLocation: () => ({ search: enrutado.search }),
  useNavigate: () => navigate,
  useParams: () => enrutado.params,
}));

import { ScoringConsolePage } from "./ScoringConsolePage";

const equipoLocal = { id: "e1", nombre: "Rosario Central Vóley" };
const equipoVisitante = { id: "e2", nombre: "Club Atlético San Jorge" };

const pizarraCompleta = {
  equipoLocal,
  equipoVisitante,
  setsLocal: 1,
  setsVisitante: 1,
  setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
  equipoSaqueId: "e1",
  estadoPartido: "EN_CURSO",
  estadoSet: "EN_CURSO",
  ultimosEventos: [],
  estadisticas: {
    sets: [
      {
        numeroSet: 1,
        esTieBreak: false,
        estado: "FINALIZADO",
        equipoLocal: { totales: { puntos: 25 } },
        equipoVisitante: { totales: { puntos: 23 } },
      },
      {
        numeroSet: 2,
        esTieBreak: false,
        estado: "FINALIZADO",
        equipoLocal: { totales: { puntos: 21 } },
        equipoVisitante: { totales: { puntos: 25 } },
      },
      {
        numeroSet: 3,
        esTieBreak: false,
        estado: "EN_CURSO",
        equipoLocal: { totales: { puntos: 21 } },
        equipoVisitante: { totales: { puntos: 18 } },
      },
    ],
    equipoLocal: { totales: { puntos: 67 } },
    equipoVisitante: { totales: { puntos: 66 } },
  },
};

function plantelLocal() {
  return [
    { id: "jl1", nombre: "Camila", apellido: "Sosa", fechaNacimiento: "1999-01-01", posicion: "ARMADOR", dorsal: 4, activo: true },
    { id: "jl2", nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "2000-01-01", posicion: "CENTRAL", dorsal: 7, activo: true },
    { id: "jl3", nombre: "Rocío", apellido: "Márquez", fechaNacimiento: "2001-01-01", posicion: "LIBERO", dorsal: 9, activo: true },
  ];
}

function opcionesLocales() {
  return {
    equipoId: "e1",
    equipoNombre: equipoLocal.nombre,
    jugadores: [
      { id: "jl1", nombre: "Camila", apellido: "Sosa", dorsal: 4, enCancha: true },
      { id: "jl2", nombre: "Lucía", apellido: "Álvarez", dorsal: 7, enCancha: true },
    ],
    Fundamentos: ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"],
  };
}

function siembra() {
  datos.enVivo = {
    pizarra: pizarraCompleta,
    estadoConexion: "en_vivo",
    ultimoEvento: null,
  };
  datos.opciones = new Map([
    ["s3-e1", opcionesLocales()],
    ["s3-e2", { equipoId: "e2", equipoNombre: equipoVisitante.nombre, jugadores: [], Fundamentos: [] }],
  ]);
  datos.plantel = new Map([["e1", plantelLocal()]]);
  datos.sustitucion.mutateAsync.mockReset();
  datos.sustitucion.isPending = false;
  enrutado.search = { set: "s3" };
  enrutado.params = { id: "p1" };
}

function renderPage() {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => root.render(<ScoringConsolePage />));
  return { container, root };
}

describe("ScoringConsolePage", () => {
  beforeEach(() => {
    navigate.mockReset();
    datos.usePlantelSpy.mockReset();
    siembra();
  });

  it("muestra el estado de carga mientras no hay pizarra", () => {
    datos.enVivo = { pizarra: null, estadoConexion: "conectando", ultimoEvento: null };
    const html = renderToStaticMarkup(<ScoringConsolePage />);

    expect(html).toContain("Cargando contenido");
  });

  it("pinta el marcador en vivo con los datos reales de la pizarra", () => {
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("Planilla en vivo");
      expect(container.textContent).toContain("Marcador actual");
      expect(container.textContent).toContain("Set 3");
      expect(container.textContent).toContain("21");
      expect(container.textContent).toContain("18");
      expect(container.textContent).toContain("Sets ganados 1 - 1");
      expect(container.textContent).toContain("saque");

      // El cuadro llega del enlace en vivo; el rótulo lo dice.
      expect(container.textContent).toContain("En vivo");
      expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain("conectada");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("ofrece la anotación con el set activo y el equipo en la búsqueda", () => {
    const { container, root } = renderPage();
    try {
      const local = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Anotar punto para Rosario Central Vóley"]',
      );
      expect(local?.getAttribute("href")).toBe(
        "/admin/matches/p1/point-entry?set=s3&equipo=e1",
      );
      const visitante = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Anotar punto para Club Atlético San Jorge"]',
      );
      expect(visitante?.getAttribute("href")).toBe(
        "/admin/matches/p1/point-entry?set=s3&equipo=e2",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("deshabilita la anotación y las sustituciones sin set activo en la búsqueda", () => {
    enrutado.search = {};
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("Sin set activo en la planilla");
      expect(container.textContent).toContain("Ir a la preparación");

      const anotar = container.querySelector('[aria-label^="Anotar punto para"][aria-disabled="true"]');
      expect(anotar).not.toBeNull();

      const sustitucion = container.querySelector<HTMLButtonElement>(
        'button[aria-label="Abrir modal de sustitución"]',
      );
      expect(sustitucion?.disabled).toBe(true);
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("arma el historial de sets con los totales de la proyección", () => {
    const html = renderToStaticMarkup(<ScoringConsolePage />);

    expect(html).toContain("Sets del partido");
    expect(html).toContain("Set 1");
    expect(html).toContain("25 - 23");
    expect(html).toContain("21 - 25");
    expect(html).toContain("Finalizado");
    expect(html).toContain('aria-current="true"');
  });

  it("lista los jugadores en cancha por equipo desde las opciones del set", () => {
    const { container, root } = renderPage();
    try {
      expect(container.textContent).toContain("Jugadores en cancha");
      const lista = container.querySelector('ul[aria-label="Jugadores en cancha de Rosario Central Vóley"]');
      expect(lista?.querySelectorAll(":scope > li")).toHaveLength(2);
      expect(container.textContent).toContain("Camila Sosa");
      expect(container.textContent).toContain("#4");

      // El visitante sin alineación guardada muestra su estado.
      expect(container.textContent).toContain("Sin alineación guardada para Club Atlético San Jorge");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("registra la sustitución contra el servicio y muestra los cambios restantes", async () => {
    datos.sustitucion.mutateAsync.mockResolvedValue({
      id: "su1",
      tipo: "REGULAR",
      cambiosRestantes: 4,
    });
    enrutado.search = { set: "s3", modal: "substitution" };

    const { container, root } = renderPage();
    try {
      const dialogo = container.querySelector('[role="dialog"]');
      expect(dialogo).not.toBeNull();
      expect(dialogo?.textContent).toContain("Sustitución - Rosario Central Vóley");

      const sale = container.querySelector<HTMLSelectElement>("#substitution-leaving-player");
      const entra = container.querySelector<HTMLSelectElement>("#substitution-entering-player");
      act(() => {
        if (sale) {
          sale.value = "jl1";
          sale.dispatchEvent(new Event("input", { bubbles: true }));
          sale.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
      act(() => {
        if (entra) {
          entra.value = "jl3";
          entra.dispatchEvent(new Event("input", { bubbles: true }));
          entra.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });

      const confirmar = container.querySelector<HTMLButtonElement>(
        '[data-testid="confirmar-sustitucion"]',
      );
      expect(confirmar?.disabled).toBe(false);
      await act(async () => {
        confirmar?.click();
      });

      expect(datos.sustitucion.mutateAsync).toHaveBeenCalledWith({
        partidoId: "p1",
        setId: "s3",
        pedido: { equipoId: "e1", jugadorSaleId: "jl1", jugadorEntraId: "jl3" },
      });
      expect(container.querySelector('[role="dialog"] [role="status"]')?.textContent).toContain(
        "Cambios restantes del equipo: 4",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("muestra el error del servicio cuando la sustitución no se puede registrar", async () => {
    datos.sustitucion.mutateAsync.mockRejectedValue(
      Object.assign(new Error("No se puede realizar sustitución: el set no está en curso"), {
        isAxiosError: false,
      }),
    );
    enrutado.search = { set: "s3", modal: "substitution" };

    const { container, root } = renderPage();
    try {
      act(() => {
        const sale = container.querySelector<HTMLSelectElement>("#substitution-leaving-player");
        if (sale) {
          sale.value = "jl1";
          sale.dispatchEvent(new Event("input", { bubbles: true }));
          sale.dispatchEvent(new Event("change", { bubbles: true }));
        }
        const entra = container.querySelector<HTMLSelectElement>("#substitution-entering-player");
        if (entra) {
          entra.value = "jl3";
          entra.dispatchEvent(new Event("input", { bubbles: true }));
          entra.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });

      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="confirmar-sustitucion"]')?.click();
      });

      expect(container.querySelector('[role="dialog"] [role="status"]')?.textContent).toContain(
        "el set no está en curso",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("cierra el diálogo de sustitución limpiando solo esa consulta", () => {
    enrutado.search = { set: "s3", modal: "substitution" };
    const { container, root } = renderPage();
    try {
      act(() => {
        [...container.querySelectorAll("button")].find((b) => b.textContent === "Cancelar")?.click();
      });

      expect(navigate).toHaveBeenCalledTimes(1);
      const cambio = navigate.mock.calls[0][0].search as (previa: Record<string, unknown>) => unknown;
      expect(cambio({ set: "s3", modal: "substitution" })).toEqual({ set: "s3" });
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("ofrece preparar el set siguiente cuando el set termina y el resumen al cerrar el partido", () => {
    datos.enVivo = {
      pizarra: { ...pizarraCompleta, estadoSet: "FINALIZADO" },
      estadoConexion: "en_vivo",
      ultimoEvento: null,
    };
    const html = renderToStaticMarkup(<ScoringConsolePage />);
    expect(html).toContain("finalizado");
    expect(html).toContain("Preparar set siguiente");

    datos.enVivo = {
      pizarra: { ...pizarraCompleta, estadoPartido: "FINALIZADO", estadoSet: "FINALIZADO" },
      estadoConexion: "en_vivo",
      ultimoEvento: null,
    };
    const htmlCerrado = renderToStaticMarkup(<ScoringConsolePage />);
    expect(htmlCerrado).toContain("Partido finalizado");
    expect(htmlCerrado).toContain("Ver resumen");
  });

  it("prioriza pizarra.setActual.setId sobre un ?set= viejo en la URL", () => {
    enrutado.search = { set: "s1" };
    datos.enVivo = {
      pizarra: {
        ...pizarraCompleta,
        setActual: { ...pizarraCompleta.setActual, setId: "s4" },
      },
      estadoConexion: "en_vivo",
      ultimoEvento: null,
    };
    const { container, root } = renderPage();
    try {
      const local = container.querySelector<HTMLAnchorElement>(
        'a[aria-label="Anotar punto para Rosario Central Vóley"]',
      );
      expect(local?.getAttribute("href")).toBe(
        "/admin/matches/p1/point-entry?set=s4&equipo=e1",
      );
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it("muestra carga en vez de pantalla en blanco si WS abrió antes de recibir ESTADO_INICIAL", () => {
    datos.enVivo = { pizarra: null, estadoConexion: "en_vivo", ultimoEvento: null };
    const html = renderToStaticMarkup(<ScoringConsolePage />);

    expect(html).toContain("Cargando contenido");
  });

  it("no consulta plantel mientras el modal de sustitución está cerrado y resetea su estado al reabrir", async () => {
    datos.sustitucion.mutateAsync.mockResolvedValue({
      id: "su1",
      tipo: "REGULAR",
      cambiosRestantes: 4,
    });
    const { container, root } = renderPage();
    try {
      expect(datos.usePlantelSpy).not.toHaveBeenCalled();

      enrutado.search = { set: "s3", modal: "substitution" };
      act(() => root.render(<ScoringConsolePage />));
      expect(datos.usePlantelSpy).toHaveBeenCalledWith("e1");

      act(() => {
        const sale = container.querySelector<HTMLSelectElement>("#substitution-leaving-player");
        const entra = container.querySelector<HTMLSelectElement>("#substitution-entering-player");
        if (sale) {
          sale.value = "jl1";
          sale.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (entra) {
          entra.value = "jl3";
          entra.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>('[data-testid="confirmar-sustitucion"]')?.click();
      });
      expect(container.querySelector('[role="dialog"] [role="status"]')?.textContent).toContain(
        "Cambios restantes",
      );

      enrutado.search = { set: "s3" };
      act(() => root.render(<ScoringConsolePage />));
      enrutado.search = { set: "s3", modal: "substitution" };
      act(() => root.render(<ScoringConsolePage />));
      expect(container.querySelector('[role="dialog"] [role="status"]')?.textContent).toBe("");
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});
