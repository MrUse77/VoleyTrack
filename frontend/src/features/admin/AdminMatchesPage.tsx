import { useMemo, useState } from "react";
import { useEquipos } from "../../api/equipos";
import { usePartidos, type EstadoPartido } from "../../api/partidos";
import { fechaHoraEtiqueta } from "../public/formato";
import { extraerMensaje } from "../../api/types";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody } from "../../components/primitives/Card";
import { EmptyState } from "../../components/primitives/EmptyState";
import { Field, fieldControlClasses } from "../../components/primitives/Field";
import { PageHeader } from "../../components/primitives/PageHeader";
import { StatePill } from "../../components/primitives/StatePill";
import { ErrorState, LoadingState, StateBoundary } from "../../components/states/StateBoundary";
import { palabraEstado } from "../public/datosPublicos";

/**
 * Design: frontend/design/html/voleytrack-admin-partidos.html — the `.page-head` ("Partidos")
 * with a `Filtros` toggle and the accent "Crear partido" link, the collapsible `.card` filter
 * panel (the `#matches-count` line and "Limpiar filtros"), and the `.match-list` of
 * `.match-card`s: a bold "Local vs Visitante" title, the `fecha` meta and a `.state-pill`. An
 * empty result swaps the list for the design's `#matches-empty` status card.
 *
 * Los datos reales (M4.4): el listado es la proyección real de partidos y los filtros son el
 * equipo y el estado; el filtro de torneo del diseño no tiene dimensión real en el MVP, así
 * que no se renderiza. El rótulo de origen del prototipo ("Datos de referencia") describía
 * sus filas de datos de muestra y no tiene equivalente con datos reales: se fue con ellas.
 *
 * El backend no publica edición ni baja de partidos, así que la pantalla no muestra
 * controles que no existan: cada card lleva la creación como única acción disponible.
 */
type EstadoOpcion = EstadoPartido | "todos";

/** El vocabulario visual de las píldoras (programado / en vivo / finalizado). */
function pildoraEstado(estado: EstadoPartido): "programado" | "envivo" | "finalizado" {
  if (estado === "EN_CURSO") return "envivo";
  if (estado === "FINALIZADO") return "finalizado";
  return "programado";
}

const estadoOpciones: readonly { value: EstadoOpcion; label: string }[] = [
  { value: "todos", label: "Todos los estados" },
  { value: "PROGRAMADO", label: "Programado" },
  { value: "EN_CURSO", label: "En vivo" },
  { value: "FINALIZADO", label: "Finalizado" },
];

const allTeams = "todos";

export function AdminMatchesPage() {
  const partidosConsulta = usePartidos();
  const equiposConsulta = useEquipos();
  const cargando = partidosConsulta.isPending || equiposConsulta.isPending;
  const error = partidosConsulta.error ?? equiposConsulta.error;

  const partidos = useMemo(() => partidosConsulta.data ?? [], [partidosConsulta.data]);
  const equipos = useMemo(() => equiposConsulta.data ?? [], [equiposConsulta.data]);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [teamId, setTeamId] = useState(allTeams);
  const [status, setStatus] = useState<EstadoOpcion>("todos");

  const visibleMatches = partidos.filter(
    (partido) =>
      (teamId === allTeams || partido.equipoLocalId === teamId || partido.equipoVisitanteId === teamId) &&
      (status === "todos" || partido.estado === status),
  );

  return (
    <StateBoundary>
      <div>
        <PageHeader
          actions={
            <>
              <button
                aria-controls="matches-filter-panel"
                aria-expanded={isFilterOpen}
                className={buttonClasses("surface")}
                onClick={() => setIsFilterOpen((current) => !current)}
                type="button"
              >
                Filtros
              </button>
              <Link className={buttonClasses("primary")} to={"/admin/matches/create" as string}>
                Crear partido
              </Link>
            </>
          }
          className="mb-[22px]"
          description="Consulta la programación y gestiona los partidos creados."
          title="Partidos"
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
            {/* Design: `#matches-filter-panel` is a `.card.match-filters` (16px below) that
                starts `hidden` and is toggled through `aria-expanded`; it stays in the DOM so
                `aria-controls` always resolves. */}
            <Card className="mb-4" hidden={!isFilterOpen} id="matches-filter-panel" padded={false}>
              <CardBody data-testid="matches-filter-card-body">
                {/* Design: the filter panel uses the same `.form-grid` as every other admin
                    form (voleytrack-admin.css:175) — two columns. */}
                <div className="grid gap-[18px] min-[901px]:grid-cols-2">
                  <Field id="filter-team" label="Equipo">
                    <select
                      className={fieldControlClasses}
                      onChange={(event) => setTeamId(event.target.value)}
                      value={teamId}
                    >
                      <option value={allTeams}>Todos los equipos</option>
                      {equipos.map((equipo) => (
                        <option key={equipo.id} value={equipo.id}>{equipo.nombreClub}</option>
                      ))}
                    </select>
                  </Field>
                  <Field id="filter-status" label="Estado">
                    <select
                      className={fieldControlClasses}
                      onChange={(event) => setStatus(event.target.value as EstadoOpcion)}
                      value={status}
                    >
                      {estadoOpciones.map((opcion) => (
                        <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p aria-live="polite" className="m-0 text-[12px] text-vt-muted">
                    {visibleMatches.length} {visibleMatches.length === 1 ? "partido" : "partidos"}
                  </p>
                  <button
                    className={buttonClasses("ghost")}
                    onClick={() => {
                      setTeamId(allTeams);
                      setStatus("todos");
                    }}
                    type="button"
                  >
                    Limpiar filtros
                  </button>
                </div>
              </CardBody>
            </Card>

            {visibleMatches.length === 0 ? (
              <Card padded={false}>
                <EmptyState
                  description="Cambia los filtros o crea un nuevo partido."
                  title="No hay partidos para mostrar"
                />
              </Card>
            ) : (
              /* Design: voleytrack-admin.css:197-198 `.match-list` is a 12px-gap grid of
                 `.match-card`s, each a `minmax(0,1fr) auto` row at an 18px gap with
                 `padding:16px 18px`, a 1px --border edge and a 14px radius; below 700px the
                 card collapses to one column at an 8px gap. */
              <ul className="grid list-none gap-3 p-0">
                {visibleMatches.map((partido) => (
                  <li key={partido.id}>
                    <article className="grid gap-2 rounded-[14px] border border-vt-border bg-vt-surface px-[18px] py-4 min-[701px]:grid-cols-[minmax(0,1fr)_auto] min-[701px]:items-center min-[701px]:gap-[18px]">
                      <div className="min-w-0">
                        {/* The design's `.match-card h2` is 15px at line-height 1.3 and keeps
                            the heading's default weight, which Tailwind's preflight resets to
                            400, so the weight is restated. */}
                        <h2 className="m-0 text-[15px] font-bold leading-[1.3] text-vt-text">
                          {partido.equipoLocalNombre} vs {partido.equipoVisitanteNombre}
                        </h2>
                        <p className="mb-0 mt-1 text-[12px] text-vt-muted">
                          {fechaHoraEtiqueta(partido.fechaHora)} · {palabraEstado(partido.estado)}
                        </p>
                      </div>
                      <StatePill status={pildoraEstado(partido.estado)} />
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </StateBoundary>
  );
}
