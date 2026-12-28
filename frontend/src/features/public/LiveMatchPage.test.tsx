/* eslint-disable @typescript-eslint/no-explicit-any */ // Dobles de la capa de datos: mocks deliberadamente holgados.
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PizarraEnVivoDTO } from "../../api/pizarra";
import {
  BOCA,
  partidoEnCurso,
  partidoProximoHoy,
  pizarraEnCurso,
  plantelBoca,
  plantelRiver,
  RIVER,
} from "./datosPrueba";
import { LiveMatchPage } from "./LiveMatchPage";

let matchId = partidoEnCurso.id;

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    activeOptions: _exactMarking,
    children,
    to,
    ...props
  }: { activeOptions?: unknown; children: ReactNode; to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) => {
    void _exactMarking;

    return <a href={to} {...props}>{children}</a>;
  },
  useLocation: () => ({ search: {} }),
  useParams: () => ({ id: matchId }),
}));

const apiPartidos = vi.hoisted(() => ({
  usePartido: vi.fn<(...args: any[]) => any>(),
}));
const apiPizarra = vi.hoisted(() => ({
  usePizarraEnVivo: vi.fn<(...args: any[]) => any>(),
}));
const apiEquipos = vi.hoisted(() => ({
  usePlantel: vi.fn<(...args: any[]) => any>(),
  etiquetaPosicion: (posicion: string) =>
    ({ ARMADOR: "Armador", PUNTA_RECEPTOR: "Punta receptor", OPUESTO: "Opuesto", CENTRAL: "Central", LIBERO: "Líbero" })[posicion] ?? posicion,
}));

vi.mock("../../api/partidos", () => apiPartidos);
vi.mock("../../api/pizarra", () => apiPizarra);
vi.mock("../../api/equipos", () => apiEquipos);

const ok = <T,>(data: T) => ({ data, isPending: false, error: null });

type EstadoConexion = "conectando" | "en_vivo" | "reconectando" | "sin_conexion";

function preparar({
  partido = partidoEnCurso,
  partidoError = null as unknown,
  pizarra = pizarraEnCurso as PizarraEnVivoDTO | null,
  estadoConexion = "en_vivo" as EstadoConexion,
} = {}) {
  apiPartidos.usePartido.mockReturnValue(
    partidoError
      ? { data: undefined, isPending: false, error: partidoError }
      : ok(partido),
  );
  apiPizarra.usePizarraEnVivo.mockReturnValue({
    pizarra,
    estadoConexion,
    ultimoEvento: null,
  });
  apiEquipos.usePlantel.mockImplementation((id: string) =>
    ok(id === RIVER ? plantelRiver : id === BOCA ? plantelBoca : []),
  );
}

function classFor(html: string, testId: string) {
  const openingTag = html.match(
    new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`),
  )?.[0];

  return openingTag?.match(/class="([^"]*)"/)?.[1];
}

function tagFor(html: string, testId: string) {
  return html.match(new RegExp(`<[^>]*data-testid="${testId}"[^>]*>`))?.[0];
}

beforeEach(() => {
  matchId = partidoEnCurso.id;
  preparar();
});

describe("public live match detail", () => {
  it("owns the standalone canonical header and the design's scoreboard", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);
    const headerClass = classFor(html, "live-match-header");
    const headerContentClass = classFor(html, "live-match-header-content");
    const backClass = classFor(html, "live-match-back-control");
    const statusClass = classFor(html, "live-match-header-status");
    const scoreboardClass = classFor(html, "live-match-scoreboard");

    expect(html).toContain('data-testid="live-match-shell"');
    expect(headerClass).toContain("min-[1440px]:h-[72px]");
    expect(headerContentClass).toContain("min-[1440px]:grid-cols-[120px_minmax(0,1fr)_204px]");
    expect(headerContentClass).toContain("min-[1440px]:gap-x-11");
    expect(backClass).toContain("min-[1440px]:h-8");
    expect(backClass).toContain("min-[1440px]:w-[120px]");
    expect(statusClass).toContain("min-[1440px]:w-[204px]");
    expect(html).toContain('href="/matches"');
    expect(html).toContain("← Volver");
    expect(html).toContain("River Plate vs Boca Juniors");
    expect(html).toContain('data-status="envivo"');
    expect(html).toContain("En vivo");

    // Design: `.scoreboard` (voleytrack-live.css:3) — a 16px-radius --border hairline with
    // `padding:22px` and the design system's two-layer surface fill.
    expect(html).toContain('data-testid="live-match-scoreboard"');
    expect(scoreboardClass).toContain("rounded-2xl");
    expect(scoreboardClass).toContain("border-vt-border");
    expect(scoreboardClass).toContain("p-[22px]");
    expect(scoreboardClass).toContain("from-vt-surface-2");
    expect(scoreboardClass).toContain("to-vt-surface");
    expect(scoreboardClass).toContain("min-[720px]:grid-cols-[1fr_auto_1fr]");

    expect(html).toContain('data-testid="current-score-home">21<');
    expect(html).toContain('data-testid="current-score-away">18<');
    expect(html).toContain("SET 3");
    expect(html).toContain(`href="/teams/${RIVER}"`);
    expect(html).toContain(`href="/teams/${BOCA}"`);
  });

  it("announces the score through one polite atomic live region with a spoken alternative", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);
    const regionTag = tagFor(html, "live-score-region")!;

    expect(regionTag).toContain('aria-live="polite"');
    expect(regionTag).toContain('aria-atomic="true"');
    expect(html).toContain(
      "River Plate 2 sets, Boca Juniors 1 set. Set 3: 21 a 18. Saca River Plate.",
    );
    expect(html).toContain('data-testid="live-set-score"');
    expect(html).toContain("font-mono tabular-nums");
  });

  it("keeps the score as the only live region while the pills stay readable content", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html.match(/aria-live=/g)).toHaveLength(1);
    expect(html.match(/aria-atomic=/g)).toHaveLength(1);

    const scoreRegion = tagFor(html, "live-score-region")!;
    expect(scoreRegion).toContain('role="status"');

    expect(html).toContain("SET 3 EN VIVO");
    expect(html).toContain("EN VIVO");
    expect(html).not.toContain("AUTO · 2s");
    const dangerFilledPills = html.match(/<span class="[^"]*bg-vt-danger[^"]*"[^>]*>/g) ?? [];
    expect(dangerFilledPills.length).toBeGreaterThan(0);
    for (const pill of dangerFilledPills) {
      expect(pill).not.toContain("role=");
      expect(pill).not.toContain("aria-live");
    }
  });

  it("renders the court graphic without inventing positions that the backend does not publish", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);
    const courtClass = classFor(html, "court-graphic");

    expect(html).toContain('id="court-rotations-heading"');
    // La alineación en cancha todavía no es pública: la cancha se dibuja sin
    // jugadores en posición en lugar de inventarlos.
    expect(html.match(/data-testid="court-position"/g) ?? []).toHaveLength(0);
    expect(html.match(/data-testid="volleyball-net"/g)).toHaveLength(1);
    expect(html.match(/data-testid="attack-line"/g)).toHaveLength(2);
    expect(courtClass).toContain("bg-vt-surface-2");
    expect(courtClass).toContain("aspect-[18/9]");
    expect(courtClass).toContain("rounded-[14px]");

    const description = html.match(
      /<p class="sr-only" id="court-rotations-description">([^<]*)<\/p>/,
    )?.[1];
    expect(description).toContain("Cancha dividida por la red central.");
    expect(description).toContain("River Plate ocupa la mitad izquierda");
    expect(description).toContain("Boca Juniors ocupa la mitad derecha");
    expect(description).toContain("Saca River Plate.");
    expect(html).toContain('aria-label="River Plate, rotación actual"');
    expect(html).toContain('aria-label="Boca Juniors, rotación actual"');
    expect(html).toContain("0 jugadores");
    expect(html).toContain("Saque: River Plate");
    expect(html).not.toContain("Registrar punto");
  });

  it("encodes the structural card form, the design's headings and the timeline geometry", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    for (const testId of [
      "set-history-card",
      "court-rotations",
      "live-events",
      "team-statistics",
      "top-scorers",
      "roster-home",
      "roster-away",
      "match-metadata",
    ]) {
      const cardClass = classFor(html, testId);
      expect(cardClass, `${testId} should be a structural Card`).toContain("overflow-hidden");
      expect(cardClass).not.toContain("p-6");
    }

    expect(html).toContain('id="live-events-heading"');
    expect(html).toContain("EN VIVO");
    expect(html).not.toContain("AUTO · 2s");
    const listTag = tagFor(html, "live-event-list")!;
    expect(listTag.startsWith("<ol")).toBe(true);
    expect(html.match(/data-testid="live-event"/g)).toHaveLength(2);
    expect(classFor(html, "live-event")).toContain("last:mb-0");
  });

  it("renders the live events newest first with their real fundamentals", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain('data-testid="live-event-list"');
    expect(html).toContain("Error de saque</b> — Martina Fernández");
    expect(html).toContain("Ataque</b> — Lucía Álvarez");
    expect(html).toContain("· Set 3");
    // El más reciente va primero, anunciado en palabras.
    expect(html).toContain("Evento más reciente.");
    expect(html.indexOf("Error de saque")).toBeLessThan(html.indexOf("Ataque</b>"));
  });

  it("renders the set history, the comparative team statistics and the top scorers", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    // El historial muestra el set en juego (la proyección no publica los
    // sets anteriores).
    expect(html).toContain("Historial de sets");
    expect(html).toContain("Resultado del partido · River Plate vs Boca Juniors");
    expect(html).toContain("SET 3 EN VIVO");
    expect(html.match(/data-testid="set-history-item"/g)).toHaveLength(1);
    expect(html).toContain("En vivo");
    expect(html).toContain("21 <small");
    expect(html).toContain("</small> 18");

    expect(html).toContain('data-testid="team-statistics"');
    expect(html).toContain("Estadísticas por equipo");
    expect(html).toContain("Comparativa del partido · Set 3");
    expect(html.match(/data-testid="team-stat-row"/g)).toHaveLength(4);
    for (const category of [
      "Ataques punto",
      "Bloqueos punto",
      "Saques punto",
      "Errores no forzados",
    ]) {
      expect(html).toContain(category);
    }
    expect(html).toContain("Ataques punto: River Plate 12, Boca Juniors 12");

    expect(html).toContain("Top anotadores");
    expect(html).toContain("Puntos acumulados");
    expect(html).toContain("TOP 3");
    expect(html.match(/data-testid="top-scorer"/g)).toHaveLength(2);
    expect(html).toContain("01");
    expect(html).toContain("Lucía Álvarez");
    expect(html).toContain(">12 <small");
    expect(html).toContain("Martina Fernández");
  });

  it("renders both teams' individual roster lines from the real statistics and plantel", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain("Estadísticas individuales");
    expect(html).toContain("Rendimiento del partido · PTS, ATA, BLQ y ACE");
    expect(html).toContain("2 JUGADORES");
    expect(html).toContain('data-testid="roster-grid"');
    expect(html.match(/data-testid="roster-player"/g)).toHaveLength(2);
    expect(html).toContain('data-testid="roster-home"');
    expect(html).toContain('data-testid="roster-away"');
    expect(classFor(html, "roster-home")).toContain("border-t-vt-blue");
    expect(classFor(html, "roster-away")).toContain("border-t-vt-accent");
    for (const label of ["PTS", "ATA", "BLQ", "ACE"]) {
      expect(html).toContain(`>${label}</small>`);
    }
    // Dorsal y rol reales del plantel; puntos reales de las estadísticas.
    expect(html).toContain("Lucía Álvarez #7");
    expect(html).toContain(">Armador</p>");
    expect(html).toContain(">12<small");
    expect(html).toContain("Martina Fernández #3");
    expect(html).toContain(">Central</p>");
  });

  it("keeps the match metadata as label/value rows and the standalone content geometry", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);
    const contentClass = classFor(html, "live-match-content");

    expect(html).toContain("Información del partido");
    expect(html).toContain("EN CURSO");
    expect(html).toMatch(/\d{2}\/\d{2} · 21:42/);
    expect(html).toContain("Saque");
    expect(html).toContain("Identificador");
    expect(classFor(html, "match-metadata")).toContain("overflow-hidden");
    expect(html).toContain("border-b border-vt-border-2");
    expect(contentClass).toContain("w-full");
    expect(contentClass).toContain("max-w-[1368px]");
    expect(contentClass).toContain("min-[1440px]:w-[1368px]");
    expect(contentClass).not.toContain("max-w-[1104px]");
  });

  it("lays the court and the timeline out as the design's two-column row", () => {
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(classFor(html, "live-court-grid")).toContain(
      "min-[1180px]:grid-cols-[1.15fr_0.85fr]",
    );
    expect(classFor(html, "match-insights")).toContain(
      "min-[1180px]:grid-cols-[1.15fr_0.85fr]",
    );
    expect(classFor(html, "roster-grid")).toContain("min-[1180px]:grid-cols-2");
  });

  it("shows the non-blocking connection warning while reconnecting", () => {
    preparar({ estadoConexion: "reconectando" });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain('data-testid="live-connection-state"');
    expect(html).toContain("reintentando");
    expect(html).toContain('role="status"');
  });

  it("shows the loading state while the partido resolves", () => {
    apiPartidos.usePartido.mockReturnValue({ data: undefined, isPending: true, error: null });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain("Cargando contenido");
  });

  it("renders an honest scheduled-match state when the match has not started", () => {
    preparar({ partido: partidoProximoHoy, pizarra: null });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain(partidoProximoHoy.equipoLocalNombre);
    expect(html).toContain(partidoProximoHoy.equipoVisitanteNombre);
    expect(html).toContain("La cobertura en vivo todavía no está disponible para este partido.");
    expect(html).toContain('data-testid="live-match-shell"');
    expect(html).toContain('data-testid="live-match-header"');
    expect(html).toContain('data-status="programado"');
    expect(html).not.toContain('data-testid="live-match-scoreboard"');
  });

  it("renders an unknown-match fallback", () => {
    preparar({ partidoError: new Error("No se encontró el partido solicitado") });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain("Partido no encontrado");
    expect(html).toContain("No se encontró el partido solicitado");
    expect(html).toContain('href="/matches"');
    expect(html).toContain('data-testid="live-match-shell"');
    expect(html).toContain('data-status="programado"');
    expect(html).toContain("Sin datos");
    expect(html).not.toContain('data-testid="live-match-scoreboard"');
  });

  it("keeps the pizarra legible when the partido is finished without a set in play", () => {
    preparar({
      partido: { ...partidoEnCurso, estado: "FINALIZADO" },
      pizarra: { ...pizarraEnCurso, setActual: null, estadoPartido: "FINALIZADO", equipoSaqueId: null },
    });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain('data-testid="live-match-scoreboard"');
    expect(html).toContain("2 <small");
    expect(html).not.toContain("SET 0");
    expect(html).not.toContain("Visitante · Saque");
    expect(html).not.toContain("Saque: Boca Juniors");
  });

  it("shows loading state instead of error while WebSocket connects for a live match", () => {
    preparar({ pizarra: null, estadoConexion: "conectando" });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain("Cargando contenido");
    expect(html).not.toContain("No pudimos mostrar esta información");
  });

  it("does not open a WebSocket for scheduled or unknown matches", () => {
    apiPizarra.usePizarraEnVivo.mockClear();
    preparar({ partido: partidoProximoHoy, pizarra: null });
    renderToStaticMarkup(<LiveMatchPage />);
    expect(apiPizarra.usePizarraEnVivo).toHaveBeenLastCalledWith(undefined);

    apiPizarra.usePizarraEnVivo.mockClear();
    preparar({ partidoError: new Error("No encontrado") });
    renderToStaticMarkup(<LiveMatchPage />);
    expect(apiPizarra.usePizarraEnVivo).toHaveBeenLastCalledWith(undefined);
  });

  it("uses setActual.limitePuntos for tie-break progress bar", () => {
    preparar({
      pizarra: {
        ...pizarraEnCurso,
        setActual: { numeroSet: 5, esTieBreak: true, limitePuntos: 15, puntosLocal: 15, puntosVisitante: 13 },
      },
    });
    const html = renderToStaticMarkup(<LiveMatchPage />);

    expect(html).toContain('style="width:100%"');
  });
});
