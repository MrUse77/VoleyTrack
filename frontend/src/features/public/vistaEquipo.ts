// Datos reales compartidos por las cuatro rutas del recorrido público del
// equipo: identidad, plantel y los partidos del equipo filtrados en el cliente
// (la proyección de partidos no filtra por equipo).

import { useMemo } from "react";
import { useEquipo, usePlantel } from "../../api/equipos";
import { usePartidos, usePizarras, type PartidoDTO } from "../../api/partidos";
import type { PizarraEnVivoDTO } from "../../api/pizarra";

export type VistaEquipo = {
  equipo: ReturnType<typeof useEquipo>;
  plantel: ReturnType<typeof usePlantel>;
  partidosDelEquipo: PartidoDTO[];
  /** Pizarras de los partidos finalizados del equipo, por id de partido:
   * resultado real (V/D y sets) para las filas de partidos. */
  pizarrasPorPartido: Map<string, PizarraEnVivoDTO>;
  cargando: boolean;
};

export function useVistaEquipo(equipoId: string | undefined): VistaEquipo {
  const equipo = useEquipo(equipoId);
  const plantel = usePlantel(equipoId);
  const partidos = usePartidos();

  const partidosDelEquipo = useMemo(
    () =>
      (partidos.data ?? []).filter(
        (partido) => partido.equipoLocalId === equipoId || partido.equipoVisitanteId === equipoId,
      ),
    [partidos.data, equipoId],
  );

  const finalizados = useMemo(
    () => partidosDelEquipo.filter((partido) => partido.estado === "FINALIZADO"),
    [partidosDelEquipo],
  );
  const pizarras = usePizarras(finalizados.map((partido) => partido.id));
  const pizarrasPorPartido = useMemo(() => {
    const mapa = new Map<string, PizarraEnVivoDTO>();
    finalizados.forEach((partido, indice) => {
      const pizarra = pizarras[indice]?.data;
      if (pizarra) mapa.set(partido.id, pizarra);
    });
    return mapa;
  }, [finalizados, pizarras]);

  return {
    equipo,
    plantel,
    partidosDelEquipo,
    pizarrasPorPartido,
    cargando: equipo.isPending || plantel.isPending || partidos.isPending,
  };
}
