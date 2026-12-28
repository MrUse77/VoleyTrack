import { useParams } from "@tanstack/react-router";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { Badge } from "../../components/primitives/Badge";
import { Card, CardBody, CardHeader } from "../../components/primitives/Card";
import { Num } from "../../components/primitives/Num";
import { LoadingState } from "../../components/states/StateBoundary";
import { contextoEquipo, filasPartidosEquipo, filasPlantel } from "./datosPublicos";
import { useVistaEquipo } from "./vistaEquipo";
import type { TeamMatchRow, TeamRosterRow } from "./TeamJourney";
import { TeamJourney, TeamNotFound, TeamPlayerName, teamPerformanceBadges } from "./TeamJourney";

/**
 * Design: frontend/design/html/voleytrack-equipos.html, the team-detail view:
 * la vista previa del plantel real y los partidos recientes reales del equipo.
 *
 * Sin datos del backend, la pantalla lo dice: la tarjeta de estadísticas
 * agregadas del equipo y la de rendimiento no se renderizan hasta que exista
 * un agregado publicado (el diseño las exige, así que se conserva su texto
 * "sin datos" en la tarjeta de estadísticas).
 */
export function TeamDetailPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <TeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando) {
    return (
      <LoadingState />
    );
  }

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];

  if (!equipo) return <TeamNotFound />;

  const context = contextoEquipo({ equipo, plantel });
  const roster = filasPlantel(plantel);
  const partidos = filasPartidosEquipo(vista.partidosDelEquipo, equipo.id, vista.pizarrasPorPartido);
  // Los dos partidos más relevantes del equipo: el que está en juego y el
  // último finalizado, antes que los programados.
  const relevancia = (estado: string) => (estado === "EN VIVO" ? 0 : estado === "FINALIZADO" || estado === "VICTORIA" || estado === "DERROTA" ? 1 : 2);
  const recentMatches = [...partidos]
    .sort((a, b) => relevancia(a.resultLabel) - relevancia(b.resultLabel))
    .slice(0, 2);

  return (
    <TeamJourney
      activeTab="overview"
      meta={equipo.entrenador ? `Entrenador: ${equipo.entrenador}` : "Datos registrados del equipo"}
      rosterCount={plantel.length}
      {...context}
    >
      <section
        aria-label="Resumen del equipo"
        className="grid gap-6 min-[1416px]:grid-cols-[536px_540px] min-[1416px]:gap-7 min-[1416px]:translate-x-2"
        data-testid="team-overview-grid"
      >
        <PerformanceCard matches={partidos} teamId={equipo.id} />

        <div className="space-y-6 min-[1416px]:space-y-[26px]">
          <Card
            aria-label="Estadísticas del equipo"
            className="min-[1416px]:h-[246px]"
            data-testid="team-overview-stats"
            padded={false}
          >
            <CardHeader>Estadísticas del equipo</CardHeader>
            <CardBody>
              <p className="text-sm text-vt-muted">Estadísticas no disponibles para este equipo.</p>
            </CardBody>
          </Card>

          <Card
            aria-label="Últimos partidos"
            className="min-[1416px]:h-[242px]"
            data-testid="team-overview-recent-matches"
            padded={false}
          >
            <CardHeader>Últimos partidos</CardHeader>
            {recentMatches.length > 0 ? (
              <CardBody data-testid="team-overview-recent-matches-card-body">
                <ul className="space-y-3">
                  {recentMatches.map((row) => <RecentMatch key={row.match.id} row={row} />)}
                </ul>
              </CardBody>
            ) : (
              <CardBody>
                <p className="text-sm text-vt-muted">No hay partidos registrados para este equipo.</p>
              </CardBody>
            )}
          </Card>
        </div>

        <Card
          aria-label="Vista previa del plantel"
          className="min-w-0 min-[1416px]:h-[512px]"
          data-testid="team-overview-roster"
          padded={false}
        >
          <CardHeader>Plantel y Estadísticas</CardHeader>
          {roster.length > 0 ? (
            <CardBody data-testid="team-overview-roster-card-body">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[492px] table-fixed border-collapse text-left">
                  <colgroup data-testid="team-overview-roster-columns">
                    <col className="w-[270px]" />
                    <col className="w-[60px]" />
                    <col className="w-[60px]" />
                    <col className="w-[60px]" />
                    <col className="w-[42px]" />
                  </colgroup>
                  <thead className="bg-vt-surface-2">
                    <tr className="h-8 text-xs tracking-[0.08em] text-vt-muted">
                      <th className="pl-4 font-bold" scope="col">JUGADOR</th>
                      <th className="text-center font-bold" scope="col">PTS</th>
                      <th className="text-center font-bold" scope="col">ATA</th>
                      <th className="text-center font-bold" scope="col">BLO</th>
                      <th className="text-center font-bold" scope="col">ACE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.slice(0, 5).map((row, index) => (
                      <RosterPreviewRow index={index} key={row.player.id} row={row} />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardBody>
          ) : (
            <CardBody>
              <p className="text-sm text-vt-muted">No hay jugadores registrados para este equipo.</p>
            </CardBody>
          )}
        </Card>
      </section>
    </TeamJourney>
  );
}


/**
 * La tarjeta "Rendimiento ÚLTIMOS 5" del diseño con los resultados reales: los
 * badges derivan de las filas de partidos (V/D con los sets de la pizarra, EN
 * VIVO y PRÓXIMO) y el readout del diseño recién cuando exista un agregado de
 * estadísticas del equipo.
 */
function PerformanceCard({ matches, teamId }: { matches: readonly TeamMatchRow[]; teamId: string }) {
  const badges = teamPerformanceBadges(matches, teamId);

  return (
    <Card className="min-[1416px]:col-span-2" data-testid="team-overview-performance" padded={false}>
      <CardHeader>
        Rendimiento
        <small>ÚLTIMOS 5</small>
      </CardHeader>
      <CardBody data-testid="team-overview-performance-card-body">
        <ul aria-label="Últimos resultados" className="mb-[14px] flex flex-wrap gap-2">
          {badges.map((badge) => (
            <li key={badge.id}>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

function RosterPreviewRow({ index, row }: { index: number; row: TeamRosterRow }) {
  return (
    <tr
      className={`h-14 ${index % 2 === 0 ? "bg-vt-surface" : "bg-vt-background"}`}
      data-testid="team-overview-roster-row"
    >
      <th className="pl-2 pr-3" scope="row">
        <TeamPlayerName
          className="font-bold text-vt-text"
          player={row.player}
        >
          <span className="mr-[10px] inline-flex size-8 items-center justify-center rounded-full bg-vt-accent text-xs font-bold text-vt-background">
            {row.player.number}
          </span>
          {row.player.fullName}
        </TeamPlayerName>
        <span className="block pl-[42px] text-xs font-normal text-vt-muted">{row.player.position}</span>
      </th>
      <td className="text-center font-black text-vt-accent">{row.stats?.points ?? "—"}</td>
      <td className="text-center font-bold text-vt-text">{row.stats?.attacks ?? "—"}</td>
      <td className="text-center font-bold text-vt-text">{row.stats?.blocks ?? "—"}</td>
      <td className="text-center font-bold text-vt-text">{row.stats?.aces ?? "—"}</td>
    </tr>
  );
}

function RecentMatch({ row }: { row: TeamMatchRow }) {
  const content = (
    <div className="flex min-h-[54px] items-center justify-between gap-4 rounded-xl bg-vt-surface-2 px-4 py-2 min-[1416px]:h-[54px]">
      <div className="min-w-0">
        <p className="truncate text-sm font-black text-vt-text">
          {row.match.homeTeamName} vs {row.match.awayTeamName}
        </p>
        <p className="mt-1 text-xs text-vt-muted">
          {row.resultLabel === "EN VIVO" ? "En vivo" : row.resultLabel === "PRÓXIMO" ? "Programado" : "Finalizado"}
        </p>
      </div>
      <p className="shrink-0 text-lg font-black text-vt-text">
        <Num>{row.match.score ? `${row.match.score.home} - ${row.match.score.away}` : "—"}</Num>
      </p>
    </div>
  );

  return (
    <li>
      {row.match.status === "live" ? (
        <Link
          className="block rounded-xl transition hover:ring-1 hover:ring-vt-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
          to={`/matches/${row.match.id}/live` as string}
        >
          {content}
        </Link>
      ) : content}
    </li>
  );
}
