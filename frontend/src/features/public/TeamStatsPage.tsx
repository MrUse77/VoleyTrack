import { useParams } from "@tanstack/react-router";
import { Card } from "../../components/primitives/Card";
import { LoadingState } from "../../components/states/StateBoundary";
import { contextoEquipo } from "./datosPublicos";
import { useVistaEquipo } from "./vistaEquipo";
import { TeamJourney, TeamNotFound } from "./TeamJourney";

/**
 * El recorrido del equipo, pestaña Estadísticas. El backend todavía no
 * publica un agregado por equipo (las estadísticas son por partido), así que
 * la pantalla muestra el bloque "sin estadísticas" del diseño con los datos
 * de identidad reales del héroe y las pestañas.
 */
export function TeamStatsPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <TeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando) return <LoadingState />;

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];

  if (!equipo) return <TeamNotFound />;

  return (
    <TeamJourney
      activeTab="stats"
      meta={equipo.entrenador ? `Entrenador: ${equipo.entrenador}` : "Datos registrados del equipo"}
      rosterCount={plantel.length}
      {...contextoEquipo({ equipo, plantel })}
    >
      <Card>
        <h2 className="text-xl font-black text-vt-text">Estadísticas del Equipo</h2>
        <p className="mt-4 text-sm text-vt-muted">
          No hay estadísticas agregadas publicadas para este equipo. Cuando un
          partido esté en curso, sus estadísticas en vivo se ven en el detalle
          del partido.
        </p>
      </Card>
    </TeamJourney>
  );
}
