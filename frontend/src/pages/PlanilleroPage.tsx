import { useEffect, useRef } from "react";
import { useLocation } from "@tanstack/react-router";
import { usePartidos, type EstadoPartido, type PartidoDTO } from "../api/partidos";
import { extraerMensaje } from "../api/types";
import { NavigationLink as Link } from "../components/navigation/NavigationLink";
import { Card, CardBody, CardHeader } from "../components/primitives/Card";
import { EmptyState } from "../components/primitives/EmptyState";
import { PageHeader } from "../components/primitives/PageHeader";
import { StatePill, type MatchStatus as PillStatus } from "../components/primitives/StatePill";
import { buttonClasses } from "../components/primitives/buttonClasses";
import { ErrorState, LoadingState } from "../components/states/StateBoundary";
import { fechaHoraEtiqueta } from "../features/public/formato";

/**
 * The planillero's own screen, now fed by the real match list.
 *
 * Design: frontend/design/html/voleytrack-planillero.html — one page with two views toggled by
 * `hidden`. `#assigned-view` is the "Partidos asignados" head above the `.match-list` of
 * `.match-card.match-select` rows; `#setup-view` is the "Setup" head above the
 * "Partido seleccionado" card with the `setup-grid` of two teams and the `form-actions` row.
 *
 * The data now comes from the match listing of the capa de datos. Each row carries its own
 * destination, because the backend drives what can be done with a match:
 * - `PROGRAMADO` rows open this page's own setup view (`?partido=<id>`), and its action leads to
 *   the preparation screen, where the set, the lineups, the initial serve and the match start
 *   happen against the real endpoints.
 * - `EN_CURSO` rows go straight to the scoring console for that match.
 * - `FINALIZADO` rows go to the post-match summary.
 *
 * The tournament the design prints has no counterpart in the match projection, so the meta line
 * shows the real date and time instead. The row keeps the design's state pill, whose word is
 * derived from the backend status rather than from a fixture dimension.
 */

function palabraEstado(estado: EstadoPartido): string {
  if (estado === "EN_CURSO") return "En curso";
  if (estado === "FINALIZADO") return "Finalizado";
  return "Programado";
}

function pillPorEstado(estado: EstadoPartido): PillStatus {
  if (estado === "EN_CURSO") return "envivo";
  if (estado === "FINALIZADO") return "finalizado";
  return "programado";
}

/** El orden del panel: el trabajo en curso primero, luego lo programado y al
 * final lo cerrado. Empates por fecha y hora para una lista estable. */
const PESO_ESTADO: Record<EstadoPartido, number> = {
  EN_CURSO: 0,
  PROGRAMADO: 1,
  FINALIZADO: 2,
};

function ordenarPartidos(partidos: PartidoDTO[]): PartidoDTO[] {
  return [...partidos].sort((a, b) => {
    const porEstado = PESO_ESTADO[a.estado] - PESO_ESTADO[b.estado];
    if (porEstado !== 0) return porEstado;
    return a.fechaHora.localeCompare(b.fechaHora);
  });
}

export function PlanilleroPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const consulta = usePartidos();
  const partidos = consulta.data ?? [];
  const ordenados = ordenarPartidos(partidos);

  const selectedId = typeof location.search.partido === "string" ? location.search.partido : "";
  const selectedMatch = ordenados.find((match) => match.id === selectedId);
  const selected = selectedMatch?.id ?? "";

  // The design moves focus into the view it just opened — the setup heading — and back to the
  // match the user came from when it returns to the list. The selection is remembered from the
  // resolved view rather than from the click, so a reloaded or linked setup URL returns correctly
  // too. A first mount with no selection moves nothing at all, so a direct visit never steals
  // focus.
  const setupTitleRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const lastSelectedId = useRef("");

  useEffect(() => {
    if (selected) {
      lastSelectedId.current = selected;
      setupTitleRef.current?.focus();
      return;
    }

    if (!lastSelectedId.current) return;

    const list = listRef.current;
    const target =
      list?.querySelector<HTMLAnchorElement>(`a[data-match-id="${lastSelectedId.current}"]`) ??
      list?.querySelector<HTMLAnchorElement>("a[data-match-id]");

    lastSelectedId.current = "";
    target?.focus();
  }, [selected]);

  if (consulta.isPending) {
    return (
      <div className="mx-auto w-full max-w-[960px]" data-testid="planillero-screen">
        <PageHeader
          className="mb-[22px]"
          description="Selecciona un partido para preparar la planilla."
          title="Partidos asignados"
        />
        <LoadingState />
      </div>
    );
  }

  if (consulta.error) {
    return (
      <div className="mx-auto w-full max-w-[960px]" data-testid="planillero-screen">
        <PageHeader
          className="mb-[22px]"
          description="Selecciona un partido para preparar la planilla."
          title="Partidos asignados"
        />
        <ErrorState />
        <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(consulta.error)}</p>
      </div>
    );
  }

  if (selectedMatch) {
    return (
      <div className="mx-auto w-full max-w-[960px]" data-testid="planillero-screen">
        <PageHeader
          actions={
            <Link className={buttonClasses("ghost")} to={"/planillero" as string}>
              Volver a partidos
            </Link>
          }
          className="mb-[22px]"
          description={fechaHoraEtiqueta(selectedMatch.fechaHora)}
          eyebrow="Preparación del partido"
          headingRef={setupTitleRef}
          title="Setup"
        />

        <Card padded={false}>
          <CardHeader data-testid="planillero-setup-card-head">
            Partido seleccionado <small>Estado: {palabraEstado(selectedMatch.estado)}</small>
          </CardHeader>
          <CardBody data-testid="planillero-setup-card-body">
            <div
              className="grid gap-[18px] text-center min-[701px]:grid-cols-[1fr_auto_1fr] min-[701px]:items-center"
              data-testid="planillero-setup-grid"
            >
              <div
                className="rounded-[12px] border border-vt-border-2 bg-vt-background p-[18px] text-[16px] font-extrabold text-vt-text"
                data-testid="planillero-setup-team"
              >
                {selectedMatch.equipoLocalNombre}
              </div>
              <p
                className="m-0 font-mono text-[11px] font-extrabold text-vt-muted uppercase"
                data-testid="planillero-setup-versus"
              >
                contra
              </p>
              <div
                className="rounded-[12px] border border-vt-border-2 bg-vt-background p-[18px] text-[16px] font-extrabold text-vt-text"
                data-testid="planillero-setup-team"
              >
                {selectedMatch.equipoVisitanteNombre}
              </div>
            </div>
            <div
              className="mt-[22px] flex justify-end gap-[10px] border-t border-vt-border-2 pt-[18px]"
              data-testid="planillero-setup-actions"
            >
              <Link
                className={buttonClasses("primary")}
                data-testid="planillero-start-match"
                search={
                  selectedMatch.estado === "PROGRAMADO"
                    ? { partido: selectedMatch.id }
                    : undefined
                }
                to={
                  selectedMatch.estado === "PROGRAMADO"
                    ? ("/admin/matches/setup" as string)
                    : selectedMatch.estado === "EN_CURSO"
                      ? (`/admin/matches/${selectedMatch.id}/scoring` as string)
                      : (`/admin/matches/${selectedMatch.id}/summary` as string)
                }
              >
                {selectedMatch.estado === "PROGRAMADO"
                  ? "Preparar partido"
                  : selectedMatch.estado === "EN_CURSO"
                    ? "Abrir planilla"
                    : "Ver resumen"}
              </Link>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[960px]" data-testid="planillero-screen">
      <PageHeader
        className="mb-[22px]"
        description="Selecciona un partido para preparar la planilla."
        title="Partidos asignados"
      />

      {ordenados.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            description="Los partidos creados por administración aparecerán aquí."
            title="No hay partidos creados"
          />
        </Card>
      ) : (
        <ul
          aria-label="Partidos asignados"
          className="grid list-none gap-3 p-0"
          data-testid="planillero-assigned-matches"
          ref={listRef}
        >
          {ordenados.map((match) => (
            <li key={match.id}>
              <Link
                className="grid w-full gap-2 rounded-[14px] border border-vt-border bg-vt-surface px-[18px] py-4 text-left transition-colors hover:border-vt-accent/60 focus-visible:border-vt-accent focus-visible:shadow-[0_0_0_5px_var(--color-vt-background)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-vt-accent min-[701px]:grid-cols-[minmax(0,1fr)_auto] min-[701px]:items-center min-[701px]:gap-[18px]"
                data-match-id={match.id}
                search={
                  match.estado === "PROGRAMADO"
                    ? { partido: match.id }
                    : undefined
                }
                to={
                  match.estado === "PROGRAMADO"
                    ? ("/planillero" as string)
                    : match.estado === "EN_CURSO"
                      ? (`/admin/matches/${match.id}/scoring` as string)
                      : (`/admin/matches/${match.id}/summary` as string)
                }
              >
                <span className="min-w-0">
                  <h2 className="m-0 text-[15px] font-bold leading-[1.3] text-vt-text">
                    {match.equipoLocalNombre} vs {match.equipoVisitanteNombre}
                  </h2>
                  <span className="mt-1 block text-[12px] text-vt-muted">
                    {palabraEstado(match.estado)} · {fechaHoraEtiqueta(match.fechaHora)}
                  </span>
                </span>
                <StatePill status={pillPorEstado(match.estado)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
