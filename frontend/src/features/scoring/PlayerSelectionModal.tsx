import { useMemo } from "react";
import { Modal } from "../../components/primitives/Modal";
import type { MiembroPlantelDTO } from "../../api/equipos";
import { etiquetaPosicion as etiquetaPosicionPlantel } from "../../api/equipos";
import { etiquetaPosicionCancha } from "../../api/scoring";

/**
 * El diálogo de asignación de la preparación: elige qué miembro del plantel
 * real ocupa una posición de cancha de un equipo. Los datos llegan por props
 * desde la pantalla de preparación (el plantel de la capa de datos); el
 * diálogo no consulta ni guarda nada por sí mismo.
 */

interface PlayerSelectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Nombre del equipo al que pertenece la asignación. */
  equipoNombre: string;
  /** Posición de cancha que se está llenando (1 a 6); nula si no hay objetivo. */
  posicion: number | null;
  /** Plantel del equipo, tal como lo entrega la capa de datos. */
  jugadores: MiembroPlantelDTO[];
  /** Posición → jugadorId ya asignado en este equipo. */
  asignados: Record<number, string>;
  onSeleccionar: (jugadorId: string) => void;
  onQuitar: () => void;
}

export function PlayerSelectionModal({
  isOpen,
  onClose,
  equipoNombre,
  posicion,
  jugadores,
  asignados,
  onSeleccionar,
  onQuitar,
}: PlayerSelectionModalProps) {
  const jugadoresActivos = useMemo(
    () => jugadores.filter((jugador) => jugador.activo),
    [jugadores],
  );
  const jugadorActual = useMemo(
    () => (posicion === null ? undefined : asignados[posicion]),
    [asignados, posicion],
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        equipoNombre && posicion !== null
          ? `Seleccionar jugador · ${equipoNombre} · ${etiquetaPosicionCancha(posicion)}`
          : "Seleccionar jugador"
      }
    >
      <p className="mb-5 text-sm text-vt-muted">
        Elegí el jugador que ocupará esta posición. Cada jugador puede ocupar una sola posición; los
        ya asignados aparecen deshabilitados. La asignación actual permanece disponible para
        editarla.
      </p>
      <div aria-label={`Jugadores disponibles de ${equipoNombre}`} className="grid gap-2" role="group">
        {jugadoresActivos.map((jugador) => {
          const posicionOcupada = Object.entries(asignados).find(
            ([posicionAsignada, jugadorId]) =>
              jugadorId === jugador.id && Number(posicionAsignada) !== posicion,
          );
          const posicionOcupadaNumero = posicionOcupada ? Number(posicionOcupada[0]) : undefined;
          const noDisponible = posicionOcupadaNumero !== undefined;
          const esElAsignado = jugadorActual === jugador.id;
          const nombreCompleto = `${jugador.nombre} ${jugador.apellido}`;

          return (
            <button
              aria-label={
                noDisponible
                  ? `${nombreCompleto} no disponible: ya asignada a posición ${posicionOcupadaNumero}`
                  : `Asignar jugador ${nombreCompleto} a posición ${posicion}`
              }
              aria-pressed={esElAsignado}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent ${
                esElAsignado
                  ? "border-vt-accent bg-vt-accent text-vt-background"
                  : "border-vt-border bg-vt-surface text-vt-text hover:border-vt-accent"
              } disabled:cursor-not-allowed disabled:opacity-60`}
              data-player-id={jugador.id}
              disabled={noDisponible}
              key={jugador.id}
              onClick={() => onSeleccionar(jugador.id)}
              type="button"
            >
              <span>{nombreCompleto}</span>
              <span className="text-xs text-vt-muted">
                #{jugador.dorsal} · {etiquetaPosicionPlantel(jugador.posicion)}
              </span>
              {noDisponible ? (
                <span className="text-xs text-vt-muted">Ya asignada a posición {posicionOcupadaNumero}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end">
        <button
          className="rounded-lg border border-vt-border bg-vt-surface px-4 py-2 text-sm font-semibold text-vt-text hover:border-vt-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vt-accent disabled:cursor-not-allowed disabled:opacity-50"
          disabled={!jugadorActual}
          onClick={onQuitar}
          type="button"
        >
          Quitar asignación
        </button>
      </div>
    </Modal>
  );
}
