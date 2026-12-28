import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { Chip } from "../../components/primitives/Chip";
import { EmptyState } from "../../components/primitives/EmptyState";
import { LivePill } from "../../components/primitives/LivePill";
import { Num } from "../../components/primitives/Num";
import { PageHeader } from "../../components/primitives/PageHeader";
import { StatePill, type MatchStatus as PillStatus } from "../../components/primitives/StatePill";
import { ErrorState, LoadingState } from "../../components/states/StateBoundary";
import { useInicioPartido, usePartidos, usePizarra } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { fechaHoraEtiqueta } from "./formato";

/**
 * La píldora de estado del diseño no distingue un programado ya confirmado
 * para hoy: los dos estados programados del backend comparten el tratamiento
 * "Programado" del vocabulario visual (frontend/design/html/voleytrack.css:84-87).
 */
const pillStatusPorEstado = {
  EN_CURSO: "envivo",
  FINALIZADO: "finalizado",
  PROGRAMADO: "programado",
} as const satisfies Record<string, PillStatus>;

/** Las marcas de equipo del diseño son iniciales únicas (`.team-logo`). */
function teamMark(teamName: string) {
  return teamName.trim().slice(0, 1).toUpperCase();
}

/** "Local · 2 sets" / "Visitante · 1 set" (dashboard.html:53). */
function setsLabel(sets: number) {
  return `${sets} ${sets === 1 ? "set" : "sets"}`;
}

export function DashboardPage() {
  const enCurso = usePartidos({ estado: "EN_CURSO" });
  const programados = usePartidos({ estado: "PROGRAMADO" });

  const error = enCurso.error ?? programados.error;
  const cargando = enCurso.isPending || programados.isPending;

  const destacado = enCurso.data?.at(0);
  const pizarraDestacado = usePizarra(destacado?.id);
  const inicioDestacado = useInicioPartido(destacado?.id);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1104px]" data-testid="dashboard-content">
        <ErrorState />
        <p className="mt-3 text-center text-[13px] text-vt-danger">{extraerMensaje(error)}</p>
      </div>
    );
  }

  if (cargando) {
    return (
      <div className="mx-auto w-full max-w-[1104px]" data-testid="dashboard-content">
        <LoadingState />
      </div>
    );
  }

  const proximos = programados.data ?? [];
  const destacados = proximos.slice(0, 2);
  const pizarra = pizarraDestacado.data;
  const setActual = pizarra?.setActual ?? null;
  const setsLocal = pizarra?.setsLocal ?? 0;
  const setsVisitante = pizarra?.setsVisitante ?? 0;
  const bestOf = inicioDestacado.data?.cantSets ?? null;
  const setsJugados = setsLocal + setsVisitante;

  return (
    <div className="mx-auto w-full max-w-[1104px]" data-testid="dashboard-content">
        <PageHeader
          className="mb-[22px]"
          description="Vista pública principal — partido en vivo y próximos encuentros."
          title="Dashboard espectador"
        />

        <div
          className="mb-4 grid grid-cols-1 gap-4 min-[1100px]:grid-cols-[1.6fr_0.9fr]"
          data-testid="dashboard-live-grid"
        >
          {destacado ? (
            <Card
              className="bg-[radial-gradient(520px_220px_at_80%_0%,var(--color-vt-accent-soft),transparent_60%),linear-gradient(180deg,var(--color-vt-surface-2),var(--color-vt-surface))]"
              data-testid="dashboard-live-featured"
              padded={false}
            >
              <CardBody data-testid="dashboard-live-card-body">
                {/* Design: dashboard.html:51 — live pill, competition chip and a
                    mono clock line pushed to the right edge. Sin árbitro ni sede
                    publicados, la línea muestra el set y su límite de puntos. */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <LivePill
                    label={setActual ? `EN VIVO · SET ${setActual.numeroSet}` : "EN VIVO"}
                  />
                  <Chip>{fechaHoraEtiqueta(destacado.fechaHora)}</Chip>
                  <Num className="ml-auto text-[11px] text-vt-muted">
                    {setActual ? `SET ${setActual.numeroSet} · A ${setActual.limitePuntos} PUNTOS` : "DATOS EN ESPERA"}
                  </Num>
                </div>

                {/* Design: dashboard.html:52-55 — two 48px/14px team blocks and the
                    set score between them. */}
                <div className="mt-[18px] grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                  <div className="text-center">
                    <span
                      aria-hidden="true"
                      className="mx-auto mb-2 grid size-12 place-items-center rounded-[14px] bg-vt-blue text-[15px] font-black text-vt-text"
                    >
                      {teamMark(destacado.equipoLocalNombre)}
                    </span>
                    <p className="text-[15px] font-bold tracking-[-0.01em]">{destacado.equipoLocalNombre}</p>
                    <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-vt-muted">
                      Local · {setsLabel(setsLocal)}
                    </p>
                  </div>

                  <div className="text-center">
                    <p>
                      <Num className="text-[36px] font-extrabold tracking-[-0.02em]">
                        {setsLocal} <small className="text-[13px] font-bold text-vt-muted">:</small>{" "}
                        {setsVisitante}
                      </Num>
                    </p>
                    <p>
                      <Num className="text-[11px] uppercase tracking-[0.08em] text-vt-muted">
                        al mejor de {bestOf ?? "—"}
                      </Num>
                    </p>
                    <p className="mt-1.5">
                      <Num className="text-[12px] font-extrabold">
                        {setActual
                          ? <>{setActual.puntosLocal} <span className="text-vt-muted">—</span> {setActual.puntosVisitante}</>
                          : "—"}
                      </Num>
                    </p>
                  </div>

                  <div className="text-center">
                    <span
                      aria-hidden="true"
                      className="mx-auto mb-2 grid size-12 place-items-center rounded-[14px] bg-vt-accent text-[15px] font-black text-vt-background"
                    >
                      {teamMark(destacado.equipoVisitanteNombre)}
                    </span>
                    <p className="text-[15px] font-bold tracking-[-0.01em]">{destacado.equipoVisitanteNombre}</p>
                    <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-vt-muted">
                      Visitante · {setsLabel(setsVisitante)}
                    </p>
                  </div>
                </div>

                {/* Design: voleytrack.css:80-81 (`.progress`) — decorative set-progress bar. */}
                <div
                  aria-hidden="true"
                  className="mt-4 h-1 overflow-hidden rounded-full bg-vt-border-2"
                >
                  <div
                    className="h-full rounded-full bg-vt-accent"
                    style={{ width: `${bestOf ? Math.round((setsJugados / bestOf) * 100) : 0}%` }}
                  />
                </div>

                <div className="mt-3.5 flex justify-end">
                  <Link className={buttonClasses("primary")} to={`/matches/${destacado.id}/live` as string}>
                    Ver partido en vivo →
                  </Link>
                </div>
              </CardBody>
            </Card>
          ) : (
            <Card data-testid="dashboard-live-empty" padded={false}>
              <CardBody>
                <EmptyState
                  description="Cuando un partido esté en curso aparece acá con su marcador al instante."
                  title="No hay partidos en vivo"
                />
              </CardBody>
            </Card>
          )}

          {/* Design: dashboard.html:64-67 — "Próximos destacados" with two fixtures. */}
          <Card data-testid="dashboard-highlights" padded={false}>
            <CardHeader>
              Próximos destacados
              <small>HOY</small>
            </CardHeader>
            <CardBody className="flex flex-col gap-2.5" data-testid="dashboard-highlights-card-body">
              {destacados.map((proximo) => (
                <div
                  className="flex items-center gap-3 rounded-xl border border-vt-border-2 bg-vt-background p-2.5"
                  data-testid="dashboard-highlight"
                  key={proximo.id}
                >
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-vt-blue text-[13px] font-black text-vt-text"
                  >
                    {teamMark(proximo.equipoLocalNombre)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold">
                      {proximo.equipoLocalNombre} vs {proximo.equipoVisitanteNombre}
                    </p>
                    <p className="text-[11px] text-vt-muted">
                      {fechaHoraEtiqueta(proximo.fechaHora)}
                    </p>
                  </div>
                </div>
              ))}
              {destacados.length === 0 ? (
                <p className="text-[13px] text-vt-muted">No hay partidos programados.</p>
              ) : null}
              <Link
                className={buttonClasses("ghost", "md", "w-full justify-center border-dashed")}
                to="/matches"
              >
                Ver todos los partidos →
              </Link>
            </CardBody>
          </Card>
        </div>

        {/* Design: dashboard.html:70-78 — the upcoming list. Sin sede ni torneo
            publicados por la proyección, cada fila muestra fecha, partido y estado. */}
        <section aria-labelledby="upcoming-matches-heading">
          <Card data-testid="dashboard-upcoming" padded={false}>
            <div className="flex items-center justify-between gap-3 border-b border-vt-border-2 px-5 py-4">
              <h2
                className="text-[14px] font-extrabold tracking-[-0.01em]"
                id="upcoming-matches-heading"
              >
                Próximos partidos
              </h2>
              <Link className={buttonClasses("surface", "sm")} to="/matches">
                Ver todos
              </Link>
            </div>
            {proximos.length === 0 ? (
              <div className="px-5 py-4">
                <p className="text-[13px] text-vt-muted">No hay partidos programados por ahora.</p>
              </div>
            ) : (
              <ul>
                {proximos.map((proximo) => (
                  <li
                    className="grid grid-cols-[140px_1fr_100px] items-center gap-3 border-b border-vt-border-2 px-5 py-3.5 text-[13px] last:border-b-0"
                    data-testid="dashboard-upcoming-row"
                    key={proximo.id}
                  >
                    <p>
                      <Num className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-vt-muted">
                        {fechaHoraEtiqueta(proximo.fechaHora)}
                      </Num>
                    </p>
                    <Link
                      className="font-extrabold tracking-[-0.01em] hover:text-vt-accent hover:underline"
                      to={`/matches/${proximo.id}/live` as string}
                    >
                      {proximo.equipoLocalNombre} vs {proximo.equipoVisitanteNombre}
                    </Link>
                    <span className="min-[980px]:text-right">
                      <StatePill status={pillStatusPorEstado[proximo.estado]} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
    </div>
  );
}
