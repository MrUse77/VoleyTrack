import { useMemo, useState } from "react";
import { useEquipos, usePlanteles } from "../../api/equipos";
import { usePartidos, usePizarras } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Button } from "../../components/primitives/Button";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody } from "../../components/primitives/Card";
import { DataTable, type DataTableColumn } from "../../components/primitives/DataTable";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { PageHeader } from "../../components/primitives/PageHeader";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { recordEtiqueta, recordPorEquipo, type ResultadoPorEquipo } from "../public/datosPublicos";

/**
 * Design: frontend/design/html/voleytrack-admin-equipos.html — the `teams` view is a
 * `.page-head` ("Equipos") whose actions are a `Filtros` toggle and the accent
 * "Crear equipo" link, a collapsible `.card` filter panel (`#teams-filter-panel`: a
 * "Buscar por nombre" search, the `#team-results-count` aria-live line and
 * "Limpiar filtros"), and a `.table-wrap` whose columns are `Equipo | Torneo | Jugadores |
 * PG / PP` (its `PG / PP` header is marked `.num`). An empty result swaps the table for the
 * design's `#teams-empty-state` status card.
 *
 * Los datos reales (M4.4): el listado es el catálogo del backend con la cantidad real de
 * integrantes por plantel y el récord derivado de las pizarras de los partidos finalizados
 * (el mismo cálculo del listado público, para que las dos listas no discrepen).
 *
 * Departures recorded before, kept here:
 * 1. The design's rows are `tr[onclick]`; an anchor is the same destination with link
 *    semantics instead of a click handler on a row.
 * 2. The design's "Torneo" filter and column have no real dimension in the MVP: the filter
 *    select is not rendered rather than shipped with a control whose only option is the
 *    current value, and the column prints an em dash.
 * 3. La baja y la edición del equipo viven en su pantalla de detalle (el registro existe
 *    ahí), así que la fila no agrega acciones que el diseño no declara.
 */
type AdminTeamRow = Readonly<{
  id: string;
  name: string;
  tournamentName: string | null;
  playerCount: number | null;
  record: string | null;
}>;

/** The design's own `normalizeSearch`: strip accents, lower-case, trim. */
function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-ES")
    .trim();
}

export function AdminTeamsPage() {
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

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [nameQuery, setNameQuery] = useState("");

  const rows: AdminTeamRow[] = equipos.map((equipo, indice) => ({
    id: equipo.id,
    name: equipo.nombreClub,
    tournamentName: null,
    playerCount: planteles[indice]?.data?.length ?? null,
    record: recordEtiqueta(records.get(equipo.id)),
  }));
  const normalizedQuery = normalizeSearch(nameQuery);
  const visibleRows = rows.filter(
    (row) => !normalizedQuery || normalizeSearch(row.name).includes(normalizedQuery),
  );

  const columns: DataTableColumn<AdminTeamRow>[] = [
    {
      header: "Equipo",
      key: "name",
      render: (row) => (
        <Link
          className="font-bold text-vt-text hover:text-vt-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/admin/teams/${row.id}` as string}
        >
          {row.name}
        </Link>
      ),
    },
    // El torneo del diseño no tiene dimensión real en el MVP: la fila conserva su
    // tratamiento con la raya.
    { header: "Torneo", key: "tournamentName", render: () => "—" },
    { header: "Jugadores", key: "playerCount", render: (row) => row.playerCount ?? "—" },
    { header: "PG / PP", key: "record", numeric: true, render: (row) => row.record ?? "—" },
  ];

  return (
    <StateBoundary>
      <div>
        <PageHeader
          actions={
            <>
              <button
                aria-controls="teams-filter-panel"
                aria-expanded={isFilterOpen}
                className={buttonClasses("surface")}
                onClick={() => setIsFilterOpen((current) => !current)}
                type="button"
              >
                Filtros
              </button>
              <Link className={buttonClasses("primary")} to={"/admin/teams/create" as string}>
                Crear equipo
              </Link>
            </>
          }
          className="mb-[22px]"
          description="Listado de equipos. Seleccioná un equipo para ver su detalle."
          title="Equipos"
        />

        {error ? (
          <>
            <ErrorState />
            <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(error)}</p>
          </>
        ) : cargando ? (
          <LoadingState />
        ) : (
          <>
            {/* Design: `#teams-filter-panel` is a `.card` that starts `hidden` and is toggled by
                `#teams-filter-button` through `aria-expanded`; it stays in the DOM so
                `aria-controls` always resolves. */}
            <Card
              aria-label="Filtros del listado de equipos"
              className="mb-4"
              hidden={!isFilterOpen}
              id="teams-filter-panel"
              padded={false}
            >
              <CardBody data-testid="teams-filter-card-body">
                {/* Design: the filter panel uses the same `.form-grid` as every other admin form
                    (voleytrack-admin.css:175) — two columns. */}
                <div className="grid gap-[18px] min-[901px]:grid-cols-2">
                  <Field id="team-name-filter" label="Buscar por nombre">
                    <input
                      autoComplete="off"
                      className={fieldControlClasses}
                      onChange={(event) => setNameQuery(event.target.value)}
                      placeholder="Ej.: Ciudad Vóley"
                      type="search"
                      value={nameQuery}
                    />
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p
                    aria-live="polite"
                    className="m-0 text-[12px] text-vt-muted"
                    id="team-results-count"
                  >
                    {visibleRows.length} {visibleRows.length === 1 ? "equipo" : "equipos"}
                  </p>
                  <Button
                    onClick={() => setNameQuery("")}
                    variant="ghost"
                  >
                    Limpiar filtros
                  </Button>
                </div>
              </CardBody>
            </Card>

            {visibleRows.length === 0 ? (
              <Card padded={false}>
                {/* Design: `#teams-empty-state` copy, word for word. */}
                <EmptyState
                  description="Prueba con otro nombre o creá un equipo nuevo."
                  title="No se encontraron equipos"
                />
              </Card>
            ) : (
              <section aria-label="Listado de equipos">
                <DataTable
                  columns={columns}
                  getRowKey={(row) => row.id}
                  rows={[...visibleRows]}
                />
              </section>
            )}
          </>
        )}
      </div>
    </StateBoundary>
  );
}
