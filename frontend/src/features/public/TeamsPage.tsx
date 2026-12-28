import { useLocation, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { useEquipos, usePlanteles } from "../../api/equipos";
import { usePartidos, usePizarras } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import type { DataTableColumn } from "../../components/primitives/DataTable";
import { DataTable } from "../../components/primitives/DataTable";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Filter, FilterGroup } from "../../components/primitives/FilterGroup";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { recordEtiqueta, recordPorEquipo, type ResultadoPorEquipo } from "./datosPublicos";

type TeamListRow = Readonly<{
  id: string;
  name: string;
  tournamentName: null;
  playerCount: number | null;
  record: string | null;
}>;

/**
 * Design: frontend/design/html/voleytrack-equipos.html — the `teams` view is a
 * `.page-head` ("Equipos") over a `.table-wrap` whose columns are
 * `Equipo | Torneo | Jugadores | PG / PP` (`PG / PP` marked `.num`), plus the
 * `.team-empty` status block.
 *
 * Los datos reales: el plantel real da la cantidad de jugadores; el récord se
 * deriva de las pizarras de los partidos finalizados (gana el que más sets
 * ganó) mientras esas consultas no terminen, la columna muestra "—". La
 * columna Torneo se mantiene por fidelidad al diseño pero no tiene datos: los
 * torneos están fuera del MVP.
 */
export function TeamsPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate();
  const tournament = typeof location.search.torneo === "string" ? location.search.torneo : "todos";

  const equiposConsulta = useEquipos();
  const partidosConsulta = usePartidos();
  const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);
  const ids = useMemo(() => equipos.map((equipo) => equipo.id), [equipos]);
  const planteles = usePlanteles(ids);

  const partidos = useMemo(() => partidosConsulta.data ?? [], [partidosConsulta.data]);
  const finalizados = useMemo(
    () => partidos.filter((partido) => partido.estado === "FINALIZADO"),
    [partidos],
  );
  const pizarrasFinalizados = usePizarras(finalizados.map((partido) => partido.id));
  const pizarrasListas = pizarrasFinalizados.every((resultado) => resultado.data !== undefined);
  const records: Map<string, ResultadoPorEquipo> = pizarrasListas
    ? recordPorEquipo(finalizados, pizarrasFinalizados.map((resultado) => resultado.data))
    : new Map();

  const error = equiposConsulta.error ?? partidosConsulta.error;
  const cargando = equiposConsulta.isPending || partidosConsulta.isPending;

  const rows: TeamListRow[] = equipos.map((equipo, indice) => ({
    id: equipo.id,
    name: equipo.nombreClub,
    tournamentName: null,
    playerCount: planteles[indice]?.data?.length ?? null,
    record: recordEtiqueta(records.get(equipo.id)),
  }));

  const tournamentFilters = [{ label: "Todos", value: "todos" }];

  const columns: DataTableColumn<TeamListRow>[] = [
    {
      header: "Equipo",
      key: "name",
      render: (row) => (
        // Design: `.table-wrap tbody tr[onclick]` opens the team detail; an anchor is the
        // same destination with link semantics instead of a click handler on a row.
        <Link
          className="font-bold text-vt-text hover:text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/teams/${row.id}` as string}
        >
          {row.name}
        </Link>
      ),
    },
    { header: "Torneo", key: "tournamentName", render: () => "—" },
    { header: "Jugadores", key: "playerCount", render: (row) => row.playerCount ?? "—" },
    { header: "PG / PP", key: "record", numeric: true, render: (row) => row.record ?? "—" },
  ];

  if (error) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="teams-page-content">
          <PageHeader
            className="mb-[22px]"
            description="Equipos con su plantel y su récord de partidos."
            title="Equipos"
          />
          <ErrorState />
          <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(error)}</p>
        </div>
      </StateBoundary>
    );
  }

  if (cargando) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="teams-page-content">
          <PageHeader
            className="mb-[22px]"
            description="Equipos con su plantel y su récord de partidos."
            title="Equipos"
          />
          <LoadingState />
        </div>
      </StateBoundary>
    );
  }

  return (
    <StateBoundary>
      <div className="mx-auto w-full max-w-[1104px]" data-testid="teams-page-content">
        {/* Design: voleytrack-equipos.html:44 — `.page-head` h1 "Equipos" and its line. */}
        <PageHeader
          className="mb-[22px]"
          description="Equipos con su plantel y su récord de partidos."
          title="Equipos"
        />

        {/* El filtro de torneo del diseño no tiene dimensión real en el MVP:
            la fila conserva su tratamiento con la única opción disponible. */}
        <FilterGroup aria-label="Filtrar equipos">
          {tournamentFilters.map((filter) => (
            <Filter
              isActive={tournament === filter.value}
              key={filter.value}
              onClick={() =>
                navigate({ to: ".", search: (current) => ({ ...current, torneo: filter.value }) })
              }
            >
              {filter.label}
            </Filter>
          ))}
        </FilterGroup>

        <p
          aria-live="polite"
          className="mb-4 font-mono text-[11px] font-bold text-vt-muted"
          data-testid="teams-results-count"
        >
          <strong className="text-vt-text">{rows.length}</strong>{" "}
          {rows.length === 1 ? "equipo" : "equipos"}
        </p>

        {rows.length === 0 ? (
          /* Design: voleytrack-equipos.css:15-19 (.team-empty) and its copy at
             voleytrack-equipos.html:60. */
          <Card padded={false}>
            <EmptyState
              description="Todavía no hay equipos registrados."
              title="No hay equipos"
            />
          </Card>
        ) : (
          <Card padded={false}>
            <DataTable
              columns={columns}
              getRowKey={(row) => row.id}
              rows={[...rows]}
              wrapperClassName="rounded-none border-0 bg-transparent"
            />
          </Card>
        )}
      </div>
    </StateBoundary>
  );
}
