// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

/**
 * The four scoring screens share the migrated `PageHeader` treatment. This file
 * records what the four headers look like, as a measurement rather than
 * an assumption: the wrapper element and its classes, the header row, the eyebrow's text and
 * treatment, the heading's element, level and typography classes, the description's measure,
 * and the actions container.
 *
 * The screens now consume the capa de datos, so this suite detains it with
 * proyecciones de prueba (the same shapes the per-screen suites use).
 */

const datos = vi.hoisted(() => ({
  partido: {
    id: "p1",
    equipoLocalId: "e1",
    equipoLocalNombre: "Rosario Central Vóley",
    equipoVisitanteId: "e2",
    equipoVisitanteNombre: "Club Atlético San Jorge",
    estado: "PROGRAMADO",
  },
  inicio: { cantSets: 5, setsParaGanar: 3, estado: "PROGRAMADO" },
  pizarraSnapshot: {
    equipoLocal: { id: "e1", nombre: "Rosario Central Vóley" },
    equipoVisitante: { id: "e2", nombre: "Club Atlético San Jorge" },
    setsLocal: 2,
    setsVisitante: 1,
    estadoPartido: "FINALIZADO",
    estadisticas: null,
  },
  enVivo: {
    pizarra: {
      equipoLocal: { id: "e1", nombre: "Rosario Central Vóley" },
      equipoVisitante: { id: "e2", nombre: "Club Atlético San Jorge" },
      setsLocal: 1,
      setsVisitante: 1,
      setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
      equipoSaqueId: "e1",
      estadoPartido: "EN_CURSO",
      estadoSet: "EN_CURSO",
      ultimosEventos: [],
      estadisticas: null,
    },
    estadoConexion: "en_vivo",
    ultimoEvento: null,
  },
  equiposPartido: {
    local: { id: "e1", nombre: "Rosario Central Vóley" },
    visitante: { id: "e2", nombre: "Club Atlético San Jorge" },
  },
  opciones: {
    equipoId: "e1",
    equipoNombre: "Rosario Central Vóley",
    jugadores: [],
    Fundamentos: [],
  },
}));

vi.mock("../../api/partidos", () => ({
  usePartido: () => ({ data: datos.partido, isPending: false, error: null }),
  useInicioPartido: () => ({ data: datos.inicio, isPending: false, error: null }),
  usePizarra: () => ({ data: datos.pizarraSnapshot, isPending: false, error: null }),
  useEquiposPartido: () => ({ data: datos.equiposPartido, isPending: false, error: null }),
}));

vi.mock("../../api/pizarra", () => ({
  usePizarraEnVivo: () => datos.enVivo,
}));

vi.mock("../../api/scoring", () => ({
  esFundamentoValido: (valor: string) =>
    ["SAQUE", "ATAQUE", "BLOQUEO", "DEFENSA", "RECEPCION", "ERROR_NO_FORZADO", "ERROR_SAQUE"].includes(valor),
  etiquetaFundamento: (valor: string) => valor,
  POSICIONES_CANCHA: [4, 3, 2, 5, 6, 1].map((valor) => ({
    value: valor,
    label: `Posición ${valor}`,
    descripcion: "",
  })),
  etiquetaPosicionCancha: (posicion: number) => `Posición ${posicion}`,
  useOpcionesPunto: () => ({ data: datos.opciones, isPending: false, error: null }),
  useConfirmarPunto: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCrearSet: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGuardarAlineacion: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSeleccionarSaqueInicial: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useIniciarPartido: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRegistrarSustitucion: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("../../api/equipos", () => ({
  usePlanteles: (equipoIds: string[]) =>
    equipoIds.map(() => ({ data: [], isPending: false, error: null })),
  usePlantel: () => ({ data: [], isPending: false, error: null }),
  etiquetaPosicion: (posicion: string) => posicion,
}));

const enrutado = vi.hoisted(() => ({
  search: { set: "s3", partido: "p1" } as Record<string, unknown>,
  params: { id: "p1" } as Record<string, unknown>,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exacta,
    children,
    to,
    ...props
  }: { activeOptions?: unknown; children?: ReactNode; to: string } & ComponentPropsWithoutRef<"a">) => {
    void _exacta;
    return (
      <a href={to} {...props}>
        {children}
      </a>
    );
  },
  useLocation: () => ({ search: enrutado.search }),
  useNavigate: () => () => undefined,
  useParams: () => enrutado.params,
}));

import { MatchSetupPage } from "./MatchSetupPage";
import { PointEntryPage } from "./PointEntryPage";
import { PostMatchSummaryPage } from "./PostMatchSummaryPage";
import { ScoringConsolePage } from "./ScoringConsolePage";

/** The exact treatment `PageHeader` renders for all four screens after the migration. */
const ALIGNED_HEADER = {
  wrapperTag: "DIV",
  wrapperClass: "space-y-6",
  headerClass: "flex flex-col items-stretch gap-6 sm:flex-row sm:items-start sm:justify-between",
  columnClass: "min-w-0",
  eyebrowTag: "P",
  eyebrowClass:
    "mt-1.5 font-mono text-[9px] font-extrabold tracking-[0.06em] text-vt-muted-2 uppercase",
  headingTag: "H1",
  headingClass: "text-[28px] font-black leading-none tracking-[-0.02em] text-vt-text",
  descriptionTag: "P",
  descriptionClass: "mt-1.5 max-w-[60ch] text-[13px] text-vt-muted",
  actionsTag: "DIV",
  actionsClass: "flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end",
} as const;

type ScreenPin = {
  name: string;
  element: ReactElement;
  eyebrow: string;
  heading: string;
  description: string;
  hasActions: boolean;
};

const screens: ScreenPin[] = [
  {
    name: "ScoringConsolePage",
    element: <ScoringConsolePage />,
    eyebrow: "Planillero",
    heading: "Planilla en vivo",
    description: "Marcador y eventos en vivo desde la pizarra. Los registros se confirman contra el servicio.",
    hasActions: true,
  },
  {
    name: "PointEntryPage",
    element: <PointEntryPage />,
    eyebrow: "Planillero",
    heading: "Anotar punto",
    description: "Elegí el equipo que ganó este punto.",
    hasActions: false,
  },
  {
    name: "PostMatchSummaryPage",
    element: <PostMatchSummaryPage />,
    eyebrow: "Planillero",
    heading: "Resumen · Rosario Central Vóley vs Club Atlético San Jorge",
    description: "Resultado final, sets completados y estadísticas del partido.",
    hasActions: false,
  },
  {
    name: "MatchSetupPage",
    element: <MatchSetupPage />,
    eyebrow: "Planillero",
    heading: "Preparación del partido",
    description: "Rosario Central Vóley contra Club Atlético San Jorge · al mejor de 5 sets",
    hasActions: false,
  },
];

function render(element: ReactElement): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

function elementAt(parent: Element, index: number): HTMLElement {
  const child = parent.children[index];
  if (!(child instanceof HTMLElement)) {
    throw new Error(`expected an element at child index ${index}`);
  }
  return child;
}

describe("scoring screen headers", () => {
  for (const screen of screens) {
    it(`${screen.name} pins the migrated PageHeader treatment`, () => {
      const container = render(screen.element);
      const wrapper = elementAt(container, 0);

      // Wrapper element and its classes.
      expect(wrapper.tagName).toBe(ALIGNED_HEADER.wrapperTag);
      expect(wrapper.className).toBe(ALIGNED_HEADER.wrapperClass);

      // The header row is the wrapper's first child, and it holds the text column plus,
      // only where the screen has actions, the actions container.
      const header = elementAt(wrapper, 0);
      expect(header.tagName).toBe("HEADER");
      expect(header.className).toBe(ALIGNED_HEADER.headerClass);

      const column = elementAt(header, 0);
      expect(column.className).toBe(ALIGNED_HEADER.columnClass);
      expect(column.children).toHaveLength(3);

      const eyebrow = elementAt(column, 0);
      expect(eyebrow.tagName).toBe(ALIGNED_HEADER.eyebrowTag);
      expect(eyebrow.className).toBe(ALIGNED_HEADER.eyebrowClass);
      expect(eyebrow.textContent).toBe(screen.eyebrow);

      const heading = elementAt(column, 1);
      expect(heading.tagName).toBe(ALIGNED_HEADER.headingTag);
      expect(heading.className).toBe(ALIGNED_HEADER.headingClass);
      expect(heading.textContent).toBe(screen.heading);

      const description = elementAt(column, 2);
      expect(description.tagName).toBe(ALIGNED_HEADER.descriptionTag);
      expect(description.className).toBe(ALIGNED_HEADER.descriptionClass);
      expect(description.textContent).toBe(screen.description);

      // The migration turns each screen's header into the screen's own single h1.
      expect(container.querySelectorAll("h1")).toHaveLength(1);

      if (screen.hasActions) {
        const actions = elementAt(header, 1);
        expect(actions.tagName).toBe(ALIGNED_HEADER.actionsTag);
        expect(actions.className).toBe(ALIGNED_HEADER.actionsClass);
        expect(actions.textContent).toBe("En vivo · set En curso");
      } else {
        // No actions slot is rendered at all, which is itself the pinned shape.
        expect(header.children).toHaveLength(1);
      }
    });
  }

  it("keeps the setup screen's heading as the pack's programmatic focus target", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    act(() => root.render(<MatchSetupPage />));

    const heading = container.querySelector<HTMLHeadingElement>("h1");
    expect(heading).not.toBeNull();
    // Design: the pack's setup view gives this h1 `tabindex="-1"`
    // (frontend/design/html/voleytrack-planillero.html:25), which `PageHeader` renders only
    // because the screen supplies `headingRef`.
    expect(heading?.getAttribute("tabindex")).toBe("-1");

    act(() => heading?.focus());
    expect(document.activeElement).toBe(heading);

    act(() => root.unmount());
    container.remove();
  });
});
