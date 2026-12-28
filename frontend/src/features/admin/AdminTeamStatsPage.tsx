import { useParams } from "@tanstack/react-router";
import type { PizarraEnVivoDTO } from "../../api/pizarra";
import { Card, CardBody } from "../../components/primitives/Card";
import { Num } from "../../components/primitives/Num";
import { LoadingState } from "../../components/states/StateBoundary";
import { useVistaEquipo } from "../public/vistaEquipo";
import { AdminTeamNotFound } from "./AdminTeamNotFound";
import { AdminTeamShell } from "./AdminTeamShell";

/**
 * The admin team detail's `Estadísticas` tab.
 *
 * Design: frontend/design/html/voleytrack-admin-ver-equipo.html — a two-column grid: a card
 * headed `Equipo` holding the `.stat-bars` block (a 13px/700 label, a mono accent value and
 * an 8px `--border-2` track with an `--accent` fill), and a card headed `Jugadores
 * <small>TOP 5</small>` listing the squad's leading scorers.
 *
 * Los datos reales (M4.4): el backend no publica un agregado por equipo, pero la pizarra de
 * cada partido finalizado lleva sus estadísticas completas, así que los totales del equipo y
 * el top de anotadores se suman sobre esos partidos reales. Sin finalizados (o sin
 * estadísticas en sus pizarras) cada card muestra su bloque "sin datos" del diseño en lugar
 * de imprimir números sin respaldo. Las barras son los totales crudos (puntos, ataques,
 * bloqueos, saques), escalados contra el mayor; los porcentajes derivados del prototipo no
 * se pueden sumar entre partidos, así que no se imprimen.
 */
const BARRAS: readonly { campo: keyof TotalesEquipo; etiqueta: string }[] = [
  { campo: "puntos", etiqueta: "Puntos" },
  { campo: "ataques", etiqueta: "Ataques" },
  { campo: "bloqueos", etiqueta: "Bloqueos" },
  { campo: "saques", etiqueta: "Saques" },
];

type TotalesEquipo = {
  puntos: number;
  ataques: number;
  bloqueos: number;
  saques: number;
};

/** Suma los totales propios del equipo sobre las pizarras de sus finalizados. */
function sumaTotales(pizarras: readonly PizarraEnVivoDTO[], equipoId: string): TotalesEquipo | null {
  const total: TotalesEquipo = { puntos: 0, ataques: 0, bloqueos: 0, saques: 0 };
  let conDatos = false;

  for (const pizarra of pizarras) {
    const estadisticas = pizarra.estadisticas;
    if (!estadisticas) continue;

    const propia = estadisticas.equipoLocal.equipoId === equipoId
      ? estadisticas.equipoLocal
      : estadisticas.equipoVisitante.equipoId === equipoId
        ? estadisticas.equipoVisitante
        : null;
    if (!propia) continue;

    conDatos = true;
    total.puntos += propia.totales.puntos;
    total.ataques += propia.totales.ataques;
    total.bloqueos += propia.totales.bloqueos;
    total.saques += propia.totales.saques;
  }

  return conDatos ? total : null;
}

/** Anotadores del equipo ordenados por puntos acumulados, top 5. */
function topAnotadores(
  pizarras: readonly PizarraEnVivoDTO[],
  equipoId: string,
): readonly { id: string; fullName: string; puntos: number }[] {
  const porJugador = new Map<string, { id: string; fullName: string; puntos: number }>();

  for (const pizarra of pizarras) {
    const estadisticas = pizarra.estadisticas;
    if (!estadisticas) continue;

    const propia = estadisticas.equipoLocal.equipoId === equipoId
      ? estadisticas.equipoLocal
      : estadisticas.equipoVisitante.equipoId === equipoId
        ? estadisticas.equipoVisitante
        : null;
    if (!propia) continue;

    for (const jugador of propia.jugadores) {
      const previo = porJugador.get(jugador.jugadorId) ?? {
        id: jugador.jugadorId,
        fullName: `${jugador.nombre} ${jugador.apellido}`,
        puntos: 0,
      };
      previo.puntos += jugador.valores.puntos;
      porJugador.set(jugador.jugadorId, previo);
    }
  }

  return [...porJugador.values()].sort((a, b) => b.puntos - a.puntos).slice(0, 5);
}

export function AdminTeamStatsPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const vista = useVistaEquipo(id);

  if (vista.equipo.error) return <AdminTeamNotFound mensaje={vista.equipo.error} />;
  if (vista.cargando || !vista.equipo.data) return <LoadingState />;

  const equipo = vista.equipo.data;
  const plantel = vista.plantel.data ?? [];
  // El mapa ya está memoizado en la vista compartida; aplanarlo es barato.
  const pizarras = [...vista.pizarrasPorPartido.values()];
  const totales = sumaTotales(pizarras, equipo.id);
  const anotadores = topAnotadores(pizarras, equipo.id);
  const maxValue = totales ? Math.max(...BARRAS.map((barra) => totales[barra.campo])) : 0;

  return (
    <AdminTeamShell activeTab="stats" context={{ equipo, rosterCount: plantel.length }}>
      <div className="grid gap-4 min-[901px]:grid-cols-2">
        <Card padded={false}>
          <div className="border-b border-vt-border-2 px-[18px] py-[14px]">
            <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
              {equipo.activo ? "ACTIVO" : "INACTIVO"}
            </p>
            <h2 className="m-0 text-[16px] font-black text-vt-text">Equipo</h2>
          </div>
          <CardBody data-testid="admin-team-stats-card-body">
            {totales && maxValue > 0 ? (
              <div className="flex flex-col gap-[14px]">
                {BARRAS.map((barra) => (
                  <div key={barra.campo}>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="text-[13px] font-bold text-vt-text">{barra.etiqueta}</span>
                      <Num className="text-[13px] font-extrabold text-vt-accent">{totales[barra.campo]}</Num>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-vt-border-2">
                      <i
                        className="block h-full rounded-full bg-vt-accent"
                        style={{ width: `${Math.round((totales[barra.campo] / maxValue) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="m-0 text-[13px] text-vt-muted">
                No hay estadísticas registradas para este equipo. Se acumulan con los partidos finalizados.
              </p>
            )}
          </CardBody>
        </Card>

        <Card padded={false}>
          <div className="border-b border-vt-border-2 px-[18px] py-[14px]">
            <p className="m-0 font-mono text-[9px] font-extrabold uppercase tracking-[0.08em] text-vt-muted">
              TOP 5
            </p>
            <h2 className="m-0 text-[16px] font-black text-vt-text">Jugadores</h2>
          </div>
          <CardBody data-testid="admin-team-top-players-card-body">
            {anotadores.length > 0 ? (
              <ul aria-label="Máximos anotadores" className="m-0 list-none p-0">
                {anotadores.map((jugador) => (
                  <li
                    className="flex items-center justify-between gap-3 border-b border-vt-border-2 py-2 last:border-b-0"
                    key={jugador.id}
                  >
                    <span className="text-[13px]">
                      <b className="text-vt-text">{jugador.fullName}</b>
                    </span>
                    <Num className="text-[13px] font-bold text-vt-text">{jugador.puntos} pts</Num>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-[13px] text-vt-muted">No hay jugadores registrados para este equipo.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </AdminTeamShell>
  );
}
