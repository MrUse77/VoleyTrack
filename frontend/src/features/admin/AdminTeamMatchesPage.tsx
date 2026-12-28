import { useParams } from "@tanstack/react-router";
import { Badge, type BadgeVariant } from "../../components/primitives/Badge";
import { Card, CardBody } from "../../components/primitives/Card";
import { LoadingState } from "../../components/states/StateBoundary";
import { filasPartidosEquipo } from "../public/datosPublicos";
import { useVistaEquipo } from "../public/vistaEquipo";
import { AdminTeamNotFound } from "./AdminTeamNotFound";
import { AdminTeamShell } from "./AdminTeamShell";

/**
 * The admin team detail's `Partidos` tab.
 *
 * Design: frontend/design/html/voleytrack-admin-ver-equipo.html — a card headed
 * `Partidos` whose rows are `.mini-match`: a `.mm-result` box (the score, or `VS` for a
 * scheduled match), the two team names, the date and a state badge. The state is carried by
 * the result box's text and by the badge's word, never by colour alone.
 *
 * Los datos reales (M4.4): los partidos del equipo se filtran del listado real en el
 * cliente (la proyección no filtra por equipo) y el resultado llega de la pizarra de los
 * finalizados, igual que en la pantalla pública del mismo equipo. El eyebrow del diseño
 * llevaba el torneo, fuera del MVP, así que queda en el rótulo de estado del listado.
 */
function resultBoxClasses(label: string): string {
  if (label === "VICTORIA") return "border-vt-success/30 bg-vt-success/10 text-vt-success";
  if (label === "DERROTA") return "border-vt-danger/30 bg-vt-danger/10 text-vt-danger";
  if (label === "EN VIVO") return "border-vt-accent/35 bg-vt-accent/10 text-vt-accent";
  return "border-vt-border bg-vt-background text-vt-muted";
}

function resultBadgeVariant(label: string): BadgeVariant {
  if (label === "VICTORIA") return "ok";
  if (label === "DERROTA") return "danger";
  if (label === "EN VIVO") return "accent";
  return "default";
}

export function AdminTeamMatchesPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <AdminTeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando || !vista.equipo.data) return <LoadingState />;

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];
  const matches = filasPartidosEquipo(vista.partidosDelEquipo, equipo.id, vista.pizarrasPorPartido);

  return (
    <AdminTeamShell activeTab="matches" context={{ equipo, rosterCount: plantel.length }}>
      <Card padded={false}>
        <div className="border-b border-vt-border-2 px-[18px] py-[14px]">
          <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
            {matches.length} {matches.length === 1 ? "PARTIDO" : "PARTIDOS"}
          </p>
          <h2 className="m-0 text-[16px] font-black text-vt-text">Partidos</h2>
        </div>
        <CardBody data-testid="admin-team-matches-card-body">
          {matches.length > 0 ? (
            <ul className="m-0 list-none p-0">
              {matches.map((row) => {
                const score = row.match.score ? `${row.match.score.home}-${row.match.score.away}` : "VS";

                return (
                  <li
                    className="flex items-center gap-3 border-b border-vt-border-2 py-3 last:border-b-0"
                    key={row.match.id}
                  >
                    <span
                      className={`grid h-[30px] w-11 shrink-0 place-items-center rounded-[9px] border font-mono text-[13px] font-extrabold ${resultBoxClasses(row.resultLabel)}`}
                    >
                      {score}
                    </span>
                    <p className="m-0 min-w-0 flex-1 text-[13px] text-vt-text">
                      <b>{row.match.homeTeamName}</b> vs <b>{row.match.awayTeamName}</b>
                    </p>
                    <small className="shrink-0 text-[12px] text-vt-muted">{row.contextLabel}</small>
                    <Badge variant={resultBadgeVariant(row.resultLabel)}>{row.resultLabel}</Badge>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="m-0 text-[13px] text-vt-muted">No hay partidos registrados para este equipo.</p>
          )}
        </CardBody>
      </Card>
    </AdminTeamShell>
  );
}
