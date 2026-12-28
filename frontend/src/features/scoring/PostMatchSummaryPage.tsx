import { useParams } from "@tanstack/react-router";
import { NavigationLink as Link } from "../../components/navigation/NavigationLink";
import { usePartido, usePizarra } from "../../api/partidos";
import { extraerMensaje } from "../../api/types";
import { buttonClasses } from "../../components/primitives/buttonClasses";
import { Card } from "../../components/primitives/Card";
import { Badge } from "../../components/primitives/Badge";
import { EmptyState } from "../../components/primitives/EmptyState";
import { PageHeader } from "../../components/primitives/PageHeader";
import { LoadingState } from "../../components/states/StateBoundary";

/**
 * El resumen de un partido terminado con los datos reales del servicio: el
 * marcador final por sets, los puntos de cada set y las estadísticas por
 * equipo llegan en la proyección del partido; el máximo anotador se deriva de
 * los totales por jugador que trae esa misma proyección.
 *
 * El "Jugador del partido (MVP)" del prototipo no tiene contrapartida en el
 * servicio, así que el panel muestra el máximo anotador calculado de los
 * datos en lugar de un dato inventado.
 */

type Consulta = { data?: unknown; isPending: boolean; error: unknown };

type Valores = {
  ataques: number;
  bloqueos: number;
  saques: number;
  errores: number;
  puntosJugados: number;
  recepciones: number;
  erroresNoForzados: number;
  erroresSaque: number;
  puntos: number;
  ataquePorcentaje: number;
};

type EstadisticaEquipo = {
  equipoId: string;
  nombre: string;
  totales: Valores;
  jugadores: { jugadorId: string; nombre: string; apellido: string; valores: Valores }[];
};

type Estadisticas = {
  sets: {
    numeroSet: number;
    esTieBreak: boolean;
    estado: string;
    equipoLocal: EstadisticaEquipo;
    equipoVisitante: EstadisticaEquipo;
  }[];
};

type PizarraResumen = {
  equipoLocal: { id: string; nombre: string };
  equipoVisitante: { id: string; nombre: string };
  setsLocal: number;
  setsVisitante: number;
  estadoPartido: string;
  estadisticas: (Estadisticas & {
    equipoLocal: EstadisticaEquipo;
    equipoVisitante: EstadisticaEquipo;
  }) | null;
};

const METRICAS: { campo: keyof Valores; etiqueta: string }[] = [
  { campo: "ataques", etiqueta: "Ataques" },
  { campo: "bloqueos", etiqueta: "Bloqueos" },
  { campo: "saques", etiqueta: "Saques directos" },
  { campo: "recepciones", etiqueta: "Recepciones" },
  { campo: "erroresNoForzados", etiqueta: "Errores no forzados" },
  { campo: "erroresSaque", etiqueta: "Errores de saque" },
  { campo: "errores", etiqueta: "Errores" },
  { campo: "puntos", etiqueta: "Puntos" },
];

export function PostMatchSummaryPage() {
  const { id } = useParams({ strict: false }) as { id: string };

  const partidoConsulta = usePartido(id) as Consulta;
  const pizarraConsulta = usePizarra(id) as Consulta;
  const partido = partidoConsulta.data as
    | { equipoLocalNombre: string; equipoVisitanteNombre: string; estado: string }
    | undefined;
  const pizarra = pizarraConsulta.data as PizarraResumen | undefined;

  if (partidoConsulta.isPending || pizarraConsulta.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader
          description="Resultado final, sets completados y estadísticas del partido."
          eyebrow="Planillero"
          title="Resumen del partido"
        />
        <LoadingState />
      </div>
    );
  }

  if (partidoConsulta.error || !partido) {
    /*
     * El fallback de id desconocido, con las mismas primitivas del resto de
     * las pantallas: la Card estructural del diseño con el EmptyState
     * anunciado y el camino de vuelta como acción fantasma.
     */
    return (
      <Card padded={false}>
        <EmptyState
          description="No hay un resumen disponible para este partido."
          title="Partido no encontrado"
        />
        <div className="px-5 pb-[18px]">
          <Link className={buttonClasses("ghost")} to="/admin/matches">
            ← Volver a partidos
          </Link>
        </div>
      </Card>
    );
  }

  if (pizarraConsulta.error || !pizarra) {
    return (
      <Card padded={false}>
        <EmptyState
          description={extraerMensaje(
            pizarraConsulta.error,
            "Todavía no hay una proyección disponible para este partido.",
          )}
          title="Resumen no disponible"
        />
        <div className="px-5 pb-[18px]">
          <Link className={buttonClasses("ghost")} to="/admin/matches">
            ← Volver a partidos
          </Link>
        </div>
      </Card>
    );
  }

  const estadisticas = pizarra.estadisticas;
  const sets = estadisticas?.sets ?? [];
  const maximoAnotador = estadisticas
    ? [...estadisticas.equipoLocal.jugadores, ...estadisticas.equipoVisitante.jugadores].reduce<{
        nombre: string;
        equipo: string;
        puntos: number;
      } | null>((mejor, jugador) => {
        if (!mejor || jugador.valores.puntos > mejor.puntos) {
          const esLocal = estadisticas.equipoLocal.jugadores.includes(jugador);
          return {
            nombre: `${jugador.nombre} ${jugador.apellido}`,
            equipo: esLocal ? estadisticas.equipoLocal.nombre : estadisticas.equipoVisitante.nombre,
            puntos: jugador.valores.puntos,
          };
        }
        return mejor;
      }, null)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        description="Resultado final, sets completados y estadísticas del partido."
        eyebrow="Planillero"
        title={`Resumen · ${partido.equipoLocalNombre} vs ${partido.equipoVisitanteNombre}`}
      />
      <div className="space-y-6">
        <section aria-labelledby="final-score-heading">
          <Card className="border-vt-border p-6 sm:p-8" variant="raised">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Badge variant="success">Finalizado</Badge>
                <h2 className="mt-4 text-xl font-black text-vt-text" id="final-score-heading">
                  Marcador final
                </h2>
              </div>
              <p className="text-sm text-vt-muted">Partido terminado</p>
            </div>

            <div
              aria-label={`Marcador final: ${pizarra.equipoLocal.nombre} ${pizarra.setsLocal} sets, ${pizarra.equipoVisitante.nombre} ${pizarra.setsVisitante} sets`}
              className="mt-8 grid items-center gap-5 md:grid-cols-[1fr_auto_1fr]"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-vt-muted">Local</p>
                <p className="mt-2 text-xl font-black text-vt-text">{pizarra.equipoLocal.nombre}</p>
              </div>
              <p className="text-center text-5xl font-black tracking-tight text-vt-accent sm:text-6xl">
                {pizarra.setsLocal} – {pizarra.setsVisitante}
              </p>
              <div className="md:text-right">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-vt-muted">Visitante</p>
                <p className="mt-2 text-xl font-black text-vt-text">{pizarra.equipoVisitante.nombre}</p>
              </div>
            </div>
          </Card>
        </section>

        <section aria-labelledby="set-history-heading">
          <Card>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-vt-text" id="set-history-heading">
                  Resultados por set
                </h2>
                <p className="mt-1 text-sm text-vt-muted">Puntos de cada set completado</p>
              </div>
              <p className="text-sm font-semibold text-vt-muted">
                {sets.length > 0 ? `${sets.length} sets` : "Sin datos"}
              </p>
            </div>

            {sets.length > 0 ? (
              <ol className="mt-5 grid gap-3">
                {sets.map((set) => {
                  const puntosLocal = set.equipoLocal.totales.puntos;
                  const puntosVisitante = set.equipoVisitante.totales.puntos;
                  const ganador =
                    puntosLocal === puntosVisitante
                      ? "Sin ganador registrado"
                      : `Ganó ${puntosLocal > puntosVisitante ? pizarra.equipoLocal.nombre : pizarra.equipoVisitante.nombre}`;

                  return (
                    <li
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-vt-border bg-vt-panel px-4 py-3"
                      key={set.numeroSet}
                    >
                      <span className="min-w-20 text-sm font-bold text-vt-text">
                        Set {set.numeroSet}
                        {set.esTieBreak ? " (tie-break)" : ""}
                      </span>
                      <span
                        aria-label={`Set ${set.numeroSet}: ${pizarra.equipoLocal.nombre} ${puntosLocal}, ${pizarra.equipoVisitante.nombre} ${puntosVisitante}`}
                        className="text-xl font-black text-vt-accent"
                      >
                        {puntosLocal} – {puntosVisitante}
                      </span>
                      <span className="text-xs text-vt-muted">{ganador}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-vt-border p-4 text-sm text-vt-muted" role="status">
                No hay resultados por set disponibles para este partido.
              </p>
            )}
          </Card>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(20rem,0.75fr)]">
          <section aria-labelledby="match-stats-heading">
            <Card className="h-full">
              <div>
                <h2 className="text-lg font-black text-vt-text" id="match-stats-heading">
                  Estadísticas del partido
                </h2>
                <p className="mt-1 text-sm text-vt-muted">Totales de cada equipo registrados en la planilla</p>
              </div>

              {estadisticas ? (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[30rem] border-separate border-spacing-y-2 text-sm">
                    <caption className="sr-only">
                      Estadísticas de {pizarra.equipoLocal.nombre} y {pizarra.equipoVisitante.nombre}
                    </caption>
                    <thead>
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-bold uppercase tracking-[0.12em] text-vt-muted" scope="col">
                          Métrica
                        </th>
                        <th className="px-4 py-2 text-right text-xs font-bold uppercase tracking-[0.12em] text-vt-muted" scope="col">
                          {pizarra.equipoLocal.nombre}
                        </th>
                        <th className="px-4 py-2 text-right text-xs font-bold uppercase tracking-[0.12em] text-vt-muted" scope="col">
                          {pizarra.equipoVisitante.nombre}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {METRICAS.map((metrica) => (
                        <tr className="bg-vt-panel" key={metrica.campo}>
                          <th className="rounded-l-lg px-4 py-3 text-left font-semibold text-vt-text" scope="row">
                            {metrica.etiqueta}
                          </th>
                          <td className="px-4 py-3 text-right text-lg font-black text-vt-accent">
                            {estadisticas.equipoLocal.totales[metrica.campo]}
                          </td>
                          <td className="rounded-r-lg px-4 py-3 text-right text-lg font-black text-vt-text">
                            {estadisticas.equipoVisitante.totales[metrica.campo]}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-5 rounded-xl border border-dashed border-vt-border p-4 text-sm text-vt-muted" role="status">
                  No hay estadísticas registradas para este partido.
                </p>
              )}
            </Card>
          </section>

          <section aria-labelledby="maximo-anotador-heading">
            <Card className="h-full">
              <h2 className="text-lg font-black text-vt-text" id="maximo-anotador-heading">
                Máximo anotador
              </h2>
              {maximoAnotador ? (
                <div className="mt-6 flex items-center gap-4 rounded-xl border border-vt-accent/30 bg-vt-accent/10 p-4">
                  <div
                    aria-label={`${maximoAnotador.puntos} puntos`}
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-vt-accent text-lg font-black text-vt-background"
                    role="img"
                  >
                    {maximoAnotador.puntos}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-black text-vt-text">{maximoAnotador.nombre}</h3>
                    <p className="mt-1 text-sm font-semibold text-vt-accent">{maximoAnotador.equipo}</p>
                    <p className="mt-2 text-sm leading-5 text-vt-muted">
                      {maximoAnotador.puntos} puntos en el partido.
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-xl border border-dashed border-vt-border p-4 text-sm text-vt-muted" role="status">
                  Todavía no hay puntos por jugador para este partido.
                </p>
              )}
            </Card>
          </section>
        </div>

        <section aria-labelledby="closing-actions-heading">
          <Card className="border-vt-border bg-vt-panel p-5 sm:p-6">
            <h2 className="text-lg font-black text-vt-text" id="closing-actions-heading">
              Acciones de cierre
            </h2>
            <p className="mt-1 text-sm text-vt-muted">
              Volvé al listado de partidos o abrí la vista pública del resultado.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                className="inline-flex h-10 items-center justify-center rounded-lg bg-vt-accent px-4 text-sm font-semibold text-vt-background hover:bg-vt-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
                to="/admin/matches"
              >
                Volver a partidos
              </Link>
              <Link
                className="inline-flex h-10 items-center justify-center rounded-lg border border-vt-border px-4 text-sm font-semibold text-vt-text hover:bg-vt-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent"
                to={`/matches/${id}/live` as string}
              >
                Abrir vista pública
              </Link>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
