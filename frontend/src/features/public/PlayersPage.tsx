import { useLocation, useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { etiquetaPosicion, useEquipos, usePlanteles } from "../../api/equipos";
import { useJugadores } from "../../api/jugadores";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import type { DataTableColumn } from "../../components/primitives/DataTable";
import { DataTable } from "../../components/primitives/DataTable";
import { Card } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Filter, FilterGroup } from "../../components/primitives/FilterGroup";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { filasJugadores } from "./datosPublicos";

type PlayerListRow = Readonly<{
  id: string;
  fullName: string;
  number: number;
  teamId: string;
  teamName: string;
  position: string;
  membresias: readonly { equipoId: string; equipoNombre: string; posicion: string; dorsal: number; activo: boolean }[];
  heightLabel: null;
  points: null;
}>;

/**
 * Design: frontend/design/html/voleytrack-jugadores.html — the `players` view
 * is a `.page-head` ("Jugadores") over a `.table-wrap` whose columns are
 * `Jugador | Equipo | Posición | Altura | Pts` plus the "Ver ficha →" action.
 *
 * El backend publica la identidad del jugador y su membresía (dorsal y
 * posición dentro del plantel de cada equipo). Los jugadores sin membresía
 * activa no se listan — la misma regla que ya tenía la pantalla para fichas
 * sin origen — y las dos columnas sin fuente (Altura y Pts) muestran la raya.
 */
export function PlayersPage() {
  const location = useLocation() as { search: Record<string, unknown> };
  const navigate = useNavigate();
  const equipo = searchValue(location.search.equipo, "todos");
  const posicion = searchValue(location.search.posicion, "todas");

  const jugadoresConsulta = useJugadores();
  const equiposConsulta = useEquipos();
  const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);
  const ids = useMemo(() => equipos.map((equipo) => equipo.id), [equipos]);
  const planteles = usePlanteles(ids);

  const cargando = jugadoresConsulta.isPending || equiposConsulta.isPending
    || planteles.some((resultado) => resultado.isPending);
  const error = jugadoresConsulta.error ?? equiposConsulta.error ?? planteles.find((r) => r.error)?.error;

  const plantelesInfo = useMemo(
    () =>
      equipos.map((equipo, indice) => ({
        equipoId: equipo.id,
        equipoNombre: equipo.nombreClub,
        plantel: planteles[indice]?.data ?? [],
      })),
    [equipos, planteles],
  );
  const allRows = useMemo(
    () => filasJugadores(jugadoresConsulta.data ?? [], plantelesInfo),
    [jugadoresConsulta.data, plantelesInfo],
  );

  const rows = allRows.filter(
    (row) =>
      (equipo === "todos" || row.membresias.some((membresia) => membresia.equipoNombre === equipo)) &&
      (posicion === "todas" || row.position === posicion),
  );

  const equipoFilters = [
    { label: "Todos los equipos", value: "todos" },
    ...[...new Set(allRows.map((row) => row.teamName))].map((name) => ({ label: name, value: name })),
  ];
  const posicionFilters = [
    { label: "Todas las posiciones", value: "todas" },
    ...[...new Set(allRows.map((row) => row.position))].map((name) => ({
      label: etiquetaPosicion(name),
      value: name,
    })),
  ];

  const columns: DataTableColumn<PlayerListRow>[] = [
    {
      header: "Jugador",
      key: "fullName",
      render: (row) => (
        <Link
          className="font-bold text-vt-text hover:text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/players/${row.id}` as string}
        >
          {row.fullName} #{row.number}
        </Link>
      ),
    },
    {
      header: "Equipo",
      key: "teamName",
      render: (row) => (
        <Link
          className="text-vt-muted hover:text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/teams/${row.teamId}` as string}
        >
          {row.teamName}
        </Link>
      ),
    },
    { header: "Posición", key: "position", render: (row) => etiquetaPosicion(row.position) },
    { header: "Altura", key: "heightLabel", render: () => "—" },
    { header: "Pts", key: "points", numeric: true, render: () => "—" },
    {
      header: "Ficha",
      key: "id",
      render: (row) => (
        <Link
          aria-label={`Ver ficha de ${row.fullName}`}
          className="font-bold text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/players/${row.id}` as string}
        >
          Ver ficha →
        </Link>
      ),
    },
  ];

  if (error) {
    return (
      <StateBoundary>
        <div className="mx-auto w-full max-w-[1104px]" data-testid="players-page-content">
          <PageHeader
            className="mb-[22px]"
            description="Jugadores con su equipo y su posición en cancha."
            title="Jugadores"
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
        <div className="mx-auto w-full max-w-[1104px]" data-testid="players-page-content">
          <PageHeader
            className="mb-[22px]"
            description="Jugadores con su equipo y su posición en cancha."
            title="Jugadores"
          />
          <LoadingState />
        </div>
      </StateBoundary>
    );
  }

  return (
    <StateBoundary>
      <div className="mx-auto w-full max-w-[1104px]" data-testid="players-page-content">
        {/* Design: voleytrack-jugadores.html:44 — `.page-head` h1 "Jugadores" and its line. */}
        <PageHeader
          className="mb-[22px]"
          description="Jugadores con su equipo y su posición en cancha."
          title="Jugadores"
        />

        <FilterGroup aria-label="Filtrar jugadores por equipo">
          {equipoFilters.map((filter) => (
            <Filter
              isActive={equipo === filter.value}
              key={filter.value}
              onClick={() =>
                navigate({ to: ".", search: (current) => ({ ...current, equipo: filter.value }) })
              }
            >
              {filter.label}
            </Filter>
          ))}
        </FilterGroup>

        <FilterGroup aria-label="Filtrar jugadores por posición">
          {posicionFilters.map((filter) => (
            <Filter
              isActive={posicion === filter.value}
              key={filter.value}
              onClick={() =>
                navigate({ to: ".", search: (current) => ({ ...current, posicion: filter.value }) })
              }
            >
              {filter.label}
            </Filter>
          ))}
        </FilterGroup>

        <p
          aria-live="polite"
          className="mb-4 font-mono text-[11px] font-bold text-vt-muted"
          data-testid="players-results-count"
        >
          <strong className="text-vt-text">{rows.length}</strong>{" "}
          {rows.length === 1 ? "jugador" : "jugadores"}
        </p>

        {rows.length === 0 ? (
          <Card padded={false}>
            <EmptyState
              description="Prueba a reducir los filtros o límpialos para ver todos los jugadores."
              title="No hay jugadores que coincidan"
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

function searchValue(value: unknown, fallback: string): string {
  return typeof value === "string" && value !== "" ? value : fallback;
}
