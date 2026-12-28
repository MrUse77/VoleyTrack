import type { ReactNode } from "react";
import { useParams } from "@tanstack/react-router";
import { usePartido } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { StatePill, type MatchStatus as PillStatus } from "../../components/primitives/StatePill";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { partidoAVista } from "./datosPublicos";
import { LiveMatchPresentation, MatchMetadataPanel } from "./LiveMatchPresentation";
import { EstadoEnlace } from "./EstadoEnlace";
import { useDetalleEnVivo } from "./vistaEnVivo";

const pillStatusPorEstado = {
  EN_CURSO: "envivo",
  FINALIZADO: "finalizado",
  PROGRAMADO: "programado",
} as const satisfies Record<string, PillStatus>;

/**
 * La vista enfocada de un partido. Se renderiza con shell propio, sin el
 * shell público (ver `router.test.tsx`): desde el listado de partidos y desde
 * la card en vivo del dashboard. El `En vivo` del shell vive en `/live` y
 * comparte la misma presentación.
 *
 * Datos: el detalle del partido viene del listado REST; la pizarra se mantiene
 * viva con la sesión de la pizarra (cuadros del enlace de actualizaciones,
 * reconexión con espera creciente y respaldo por consulta del snapshot).
 */
export function LiveMatchPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const consulta = usePartido(id);
  const partido = consulta.data;
  const partidoConPizarraId = partido && partido.estado !== "PROGRAMADO" ? id : undefined;
  const vista = useDetalleEnVivo(partidoConPizarraId);

  return (
    <LiveMatchShell match={partido}>
      <StateBoundary>
        {consulta.isPending ? (
          <LoadingState />
        ) : consulta.error ? (
          <UnknownMatchState mensaje={extraerMensaje(consulta.error)} />
        ) : partido && partido.estado === "PROGRAMADO" && !vista.detalle ? (
          <ScheduledMatchDetail partido={partido} />
        ) : vista.detalle ? (
          <>
            <EstadoEnlace estado={vista.estadoConexion} />
            <LiveMatchPresentation detail={vista.detalle} />
          </>
        ) : vista.estadoConexion === "conectando" || vista.estadoConexion === "reconectando" ? (
          <LoadingState />
        ) : (
          <ErrorState />
        )}
      </StateBoundary>
    </LiveMatchShell>
  );
}

function LiveMatchShell({
  children,
  match,
}: {
  children: ReactNode;
  match?: { id: string; equipoLocalNombre: string; equipoVisitanteNombre: string; estado: "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" };
}) {
  const title = match
    ? `${match.equipoLocalNombre} vs ${match.equipoVisitanteNombre}`
    : "Detalle del partido";

  return (
    <div
      className="min-h-screen min-w-0 bg-vt-background text-vt-text"
      data-testid="live-match-shell"
    >
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-vt-accent focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-vt-background"
        href="#live-match-main"
      >
        Saltar al contenido
      </a>
      <header
        aria-label="Encabezado del partido"
        className="min-h-[72px] bg-vt-surface min-[1440px]:h-[72px]"
        data-testid="live-match-header"
      >
        <div
          className="mx-auto grid min-h-[72px] w-full max-w-[1368px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 sm:px-6 min-[1440px]:h-[72px] min-[1440px]:grid-cols-[120px_minmax(0,1fr)_204px] min-[1440px]:gap-x-11 min-[1440px]:px-0 min-[1440px]:py-0"
          data-testid="live-match-header-content"
        >
          <Link
            className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-vt-surface-2 px-3 text-xs font-bold text-vt-accent transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent min-[1440px]:h-8 min-[1440px]:w-[120px]"
            data-testid="live-match-back-control"
            to="/matches"
          >
            ← Volver
          </Link>
          <h1 className="min-w-0 truncate text-sm font-black text-vt-text sm:text-lg">
            {title}
          </h1>
          {/*
           * La píldora del encabezado es la del diseño, con la palabra del
           * estado real del partido; sin datos todavía muestra "Sin datos".
           */}
          <span
            className="flex min-w-0 items-center justify-center min-[1440px]:w-[204px]"
            data-testid="live-match-header-status"
          >
            <StatePill
              label={match ? undefined : "Sin datos"}
              status={match ? pillStatusPorEstado[match.estado] : "programado"}
            />
          </span>
        </div>
      </header>
      <main
        className="mx-auto w-full max-w-[1368px] px-4 pb-10 pt-7 sm:px-6 min-[1440px]:w-[1368px] min-[1440px]:px-0"
        data-match-id={match?.id}
        data-testid="live-match-content"
        id="live-match-main"
      >
        {children}
      </main>
    </div>
  );
}

function UnknownMatchState({ mensaje }: { mensaje?: string }) {
  return (
    <div>
      <Card padded={false}>
        <CardHeader>
          <h2 className="text-[14px] font-extrabold tracking-[-0.01em]">Partido no encontrado</h2>
        </CardHeader>
        <CardBody>
          <p className="text-[13px] text-vt-muted">
            {mensaje ?? "No existe un partido público con este identificador."}
          </p>
          <div className="mt-4">
            <Link className={buttonClasses("surface")} to="/matches">
              Ver todos los partidos
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function ScheduledMatchDetail({ partido }: { partido: NonNullable<ReturnType<typeof usePartido>["data"]> }) {
  const match = partidoAVista(partido);

  return (
    <>
      <Card data-testid="scheduled-match-detail" padded={false}>
        <CardHeader>
          <h2 className="text-[14px] font-extrabold tracking-[-0.01em]">
            Cobertura todavía no disponible
          </h2>
        </CardHeader>
        <CardBody>
          <p className="text-[13px] text-vt-muted">
            La cobertura en vivo todavía no está disponible para este partido.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px]">
            <TeamLink id={match.homeTeamId} name={match.homeTeamName} />
            <span aria-hidden="true" className="text-vt-muted">vs</span>
            <TeamLink id={match.awayTeamId} name={match.awayTeamName} />
          </div>
          <div className="mt-4">
            <Link className={buttonClasses("surface")} to="/matches">
              ← Volver
            </Link>
          </div>
        </CardBody>
      </Card>
      <MatchMetadataPanel match={match} tournamentName="" />
    </>
  );
}

function TeamLink({ id, name }: { id: string; name: string }) {
  return (
    <Link
      className="font-semibold text-vt-accent hover:underline"
      to={`/teams/${id}` as string}
    >
      {name}
    </Link>
  );
}
