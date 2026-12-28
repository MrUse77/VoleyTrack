import { PUBLIC_MATCHES } from "../../fixtures";
import { teamMatchRows, type TeamJourneyContext, type TeamMatchRow } from "../public/TeamJourney";

/**
 * Filas de partidos de un equipo para las pantallas admin: la proyección
 * propia del equipo manda; para el equipo sin proyección se recorre el
 * fixture público (la pantalla pública del mismo equipo usa datos reales de
 * la capa de datos, y estas pantallas siguen sobre fixtures hasta F4-4).
 */
export function filasPartidosAdmin(context: TeamJourneyContext): readonly TeamMatchRow[] {
  if (context.detail) return teamMatchRows(context);

  const allMatches = Object.values(PUBLIC_MATCHES).flat();
  return allMatches
    .filter((match) => match.homeTeamId === context.team.id || match.awayTeamId === context.team.id)
    .map((match) => ({
      match,
      resultLabel: match.status === "live"
        ? "EN VIVO"
        : match.status === "finished"
          ? "FINALIZADO"
          : "PRÓXIMO",
      contextLabel: match.scheduledLabel,
    }));
}
