import { useLocation, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { usePartidos, type EstadoPartido } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Filter, FilterGroup } from "../../components/primitives/FilterGroup";
import { FilterPanel, FilterPanelSelect, FilterPanelToggle } from "../../components/primitives/FilterPanel";
import { Num } from "../../components/primitives/Num";
import { PageHeader } from "../../components/primitives/PageHeader";
import { StatePill, type MatchStatus as PillStatus } from "../../components/primitives/StatePill";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { fechaHoraEtiqueta, esFuturo, esHoy } from "./formato";
import { palabraEstado } from "./datosPublicos";

/**
 * La fila de píldoras es la ventana temporal del diseño (Todos / Hoy /
 * Próximos) más los estados que el panel filtraba (En vivo / Finalizado). El
 * backend entrega el estado como PROGRAMADO | EN_CURSO | FINALIZADO, así que
 * la ventana se resuelve en el cliente sobre la fecha de cada partido.
 */
type FiltroPartidos = "all" | "live" | "today" | "upcoming" | "finished";

const allTeams = "";

const filterTabs = [
  { label: "Todos", value: "all" },
  { label: "En vivo", value: "live" },
  { label: "Hoy", value: "today" },
  { label: "Próximos", value: "upcoming" },
  { label: "Finalizados", value: "finished" },
] as const satisfies readonly { label: string; value: FiltroPartidos }[];

const pillStatusPorEstado: Record<EstadoPartido, PillStatus> = {
  EN_CURSO: "envivo",
  FINALIZADO: "finalizado",
  PROGRAMADO: "programado",
};

function matchFilter(value: unknown): FiltroPartidos {
  return value === "live" || value === "today" || value === "upcoming" || value === "finished"
    ? value
    : "all";
}

function coincideConFiltro(
  estado: EstadoPartido,
  fechaHora: string,
  filtro: FiltroPartidos,
): boolean {
  if (filtro === "all") return true;
  if (filtro === "live") return estado === "EN_CURSO";
  if (filtro === "finished") return estado === "FINALIZADO";
  if (filtro === "today") return estado === "PROGRAMADO" && esHoy(fechaHora);
  return estado === "PROGRAMADO" && esFuturo(fechaHora);
}

export function MatchesPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate();
  const status = matchFilter(location.search.status);
  const setStatus = (nextStatus: FiltroPartidos) => {
    navigate({
      to: ".",
      search: (current) => ({ ...current, status: nextStatus }),
    });
  };

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [teamId, setTeamId] = useState(allTeams);

  const consulta = usePartidos();
  const partidos = consulta.data ?? [];

  /** Las opciones del panel salen de TODO el listado, no del subconjunto
   * visible: cambiar la píldora de estado no borra opciones del panel. */
  const teamPairs: [string, string][] = partidos.flatMap((partido) => [
    [partido.equipoLocalId, partido.equipoLocalNombre],
    [partido.equipoVisitanteId, partido.equipoVisitanteNombre],
  ]);
  const teamOptions = [
    { label: "Todos", value: allTeams },
    ...[...new Map(teamPairs).entries()].map(([value, label]) => ({ label, value })),
  ];

  const matches = partidos.filter(
    (partido) =>
      coincideConFiltro(partido.estado, partido.fechaHora, status) &&
      (teamId === allTeams || partido.equipoLocalId === teamId || partido.equipoVisitanteId === teamId),
  );

  const clearFilters = () => {
    setTeamId(allTeams);
    // El "Limpiar filtros" del diseño también devuelve la fila a su primera
    // píldora (voleytrack-partidos.html:133-136).
    setStatus("all");
  };

  if (consulta.isPending) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="matches-page-content">
        <PageHeader
          className="mb-[22px]"
          description="Filtros, estados y acceso a detalle en vivo."
          title="Partidos"
        />
        <LoadingState />
      </div>
      </StateBoundary>
    );
  }

  if (consulta.error) {
    return (
      <StateBoundary>
      <div className="mx-auto w-full max-w-[1104px]" data-testid="matches-page-content">
        <PageHeader
          className="mb-[22px]"
          description="Filtros, estados y acceso a detalle en vivo."
          title="Partidos"
        />
        <ErrorState />
        <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(consulta.error)}</p>
      </div>
      </StateBoundary>
    );
  }

  return (
    <StateBoundary>
    <div className="mx-auto w-full max-w-[1104px]" data-testid="matches-page-content">
      {/*
       * Design: frontend/design/html/voleytrack.css:65-67 and
       * voleytrack-partidos.html:45 — `.page-head` above the h1 "Partidos", its
       * description line and the `Filtros` toggle in `.head-actions`.
       */}
      <PageHeader
        actions={
          <FilterPanelToggle
            controls="matches-filter-panel"
            isOpen={isFilterOpen}
            onToggle={() => setIsFilterOpen((current) => !current)}
          />
        }
        className="mb-[22px]"
        description="Filtros, estados y acceso a detalle en vivo. Click en cualquier card abre el detalle en vivo."
        title="Partidos"
      />

      {/*
       * Design: frontend/design/html/voleytrack.css:88-89 — the `.filter` pills
       * row, shared treatment with the dashboard and admin screens.
       */}
      <FilterGroup aria-label="Filtrar partidos por estado">
        {filterTabs.map((filter) => (
          <Filter
            isActive={status === filter.value}
            key={filter.value}
            onClick={() => setStatus(filter.value)}
          >
            {filter.label}
          </Filter>
        ))}
      </FilterGroup>

      {/*
       * Design: the collapsible `#matches-filter-panel` with its labelled
       * selects and footer (voleytrack-partidos.html:47-58). El select de
       * torneo del diseño no tiene contrapartida en el MVP (los torneos están
       * fuera del alcance), así que el panel lleva solo la dimensión Equipo.
       */}
      <FilterPanel
        count={matches.length}
        countPlural="partidos"
        countSingular="partido"
        countTestId="matches-results-count"
        id="matches-filter-panel"
        isOpen={isFilterOpen}
        onClear={clearFilters}
        onClose={() => setIsFilterOpen(false)}
      >
        <FilterPanelSelect
          id="matches-team-filter"
          label="Equipo"
          onChange={setTeamId}
          options={teamOptions}
          value={teamId}
        />
      </FilterPanel>

      {matches.length === 0 ? (
        /*
         * Design: voleytrack-partidos.css:22-26 (.match-empty) and its copy at
         * voleytrack-partidos.html:78.
         */
        <Card padded={false}>
          <EmptyState
            description="Prueba a reducir los filtros o límpialos para ver todos los partidos."
            title="No hay partidos que coincidan"
          />
        </Card>
      ) : (
        /*
         * Design: frontend/design/html/voleytrack.css:91-93 — the responsive
         * `.cards-grid` of `.mcard` links to the live detail.
         */
        <ul
          className="grid grid-cols-1 gap-4 min-[721px]:grid-cols-2 min-[1201px]:grid-cols-3"
          data-testid="matches-grid"
        >
          {matches.map((partido) => (
            <li key={partido.id}>
              <Link
                className="block h-full rounded-2xl border border-vt-border bg-vt-surface p-4 transition hover:-translate-y-px hover:border-vt-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
                data-testid="public-match-card"
                to={`/matches/${partido.id}/live` as string}
              >
                {/* Design: voleytrack-partidos.css:3-4 (.mcard-top) — the mono eyebrow
                    and the state pill. */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <small className="font-mono text-[10px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
                    {fechaHoraEtiqueta(partido.fechaHora)} · {palabraEstado(partido.estado).toUpperCase()}
                  </small>
                  <StatePill
                    label={fechaHoraEtiqueta(partido.fechaHora)}
                    status={pillStatusPorEstado[partido.estado]}
                  />
                </div>

                {/* Design: voleytrack-partidos.css:5-7 (.mcard-teams / .mcard-score).
                    La proyección de listado no publica el marcador: la raya del
                    diseño cubre ese caso. */}
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-vt-text">
                      {partido.equipoLocalNombre}
                    </p>
                    <p className="mt-0.5 text-[11px] text-vt-muted">Local</p>
                  </div>
                  <Num className="shrink-0 text-[18px] font-black text-vt-text">—</Num>
                  <div className="min-w-0 flex-1 text-right">
                    <p className="truncate text-[14px] font-bold text-vt-text">
                      {partido.equipoVisitanteNombre}
                    </p>
                    <p className="mt-0.5 text-[11px] text-vt-muted">Visitante</p>
                  </div>
                </div>

                {/* Design: voleytrack-partidos.css:8 (.mcard-meta) — wrapped muted
                    metadata under a hairline. */}
                <div className="mt-3 flex flex-wrap gap-2 border-t border-vt-border-2 pt-3 text-[12px] text-vt-muted">
                  <Num className="text-[12px]">{fechaHoraEtiqueta(partido.fechaHora)}</Num>
                  <span aria-hidden="true">·</span>
                  <span>Ver detalle →</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
    </StateBoundary>
  );
}
