// Vista en vivo de una pizarra: junta el detalle del partido (REST), el
// plantel de los dos equipos (dorsales y posiciones para las estadísticas
// individuales) y la sesión en vivo de la pizarra. El detalle adaptado se
// recalcula con cada cuadro de actualización.

import { useMemo } from "react";
import { usePlantel } from "../../api/equipos";
import { usePartido, type PartidoDTO } from "../../api/partidos";
import { usePizarraEnVivo } from "../../api/pizarra";
import type { EstadisticasPartidoDTO, PizarraEnVivoDTO, PuntoRegistradoDTO, EstadoConexionPizarra } from "../../api/pizarra";
import { detalleDePizarra } from "./datosPublicos";
import type { LiveMatchDetailFixture } from "../../fixtures/types";

/** El partido sintetizado desde la pizarra cuando el detalle REST no está
 * disponible todavía: la pizarra trae las dos identidades y el estado. */
function partidoDesdePizarra(partidoId: string, pizarra: PizarraEnVivoDTO): PartidoDTO {
  return {
    id: partidoId,
    equipoLocalId: pizarra.equipoLocal.id,
    equipoLocalNombre: pizarra.equipoLocal.nombre,
    equipoVisitanteId: pizarra.equipoVisitante.id,
    equipoVisitanteNombre: pizarra.equipoVisitante.nombre,
    fechaHora: "",
    estado: pizarra.estadoPartido as PartidoDTO["estado"],
  };
}

export type VistaEnVivo = {
  pizarra: PizarraEnVivoDTO | null;
  detalle: LiveMatchDetailFixture | null;
  estadoConexion: EstadoConexionPizarra;
  ultimoEvento: PuntoRegistradoDTO | null;
  estadisticas: EstadisticasPartidoDTO | null;
  partido: PartidoDTO | null;
  errorPartido: unknown;
};

export function useDetalleEnVivo(partidoId: string | undefined): VistaEnVivo {
  const consultaPartido = usePartido(partidoId);
  const { pizarra, estadoConexion, ultimoEvento } = usePizarraEnVivo(partidoId);

  const idLocal = pizarra?.equipoLocal.id;
  const idVisitante = pizarra?.equipoVisitante.id;
  const plantelLocal = usePlantel(idLocal);
  const plantelVisitante = usePlantel(idVisitante);

  const partido = consultaPartido.data ?? (pizarra && partidoId ? partidoDesdePizarra(partidoId, pizarra) : null);

  const detalle = useMemo<LiveMatchDetailFixture | null>(() => {
    if (!pizarra || !partido) return null;
    return detalleDePizarra({
      partido,
      pizarra,
      plantelLocal: plantelLocal.data ?? [],
      plantelVisitante: plantelVisitante.data ?? [],
    });
  }, [pizarra, partido, plantelLocal.data, plantelVisitante.data]);

  return {
    pizarra,
    detalle,
    estadoConexion,
    ultimoEvento,
    estadisticas: pizarra?.estadisticas ?? null,
    partido,
    errorPartido: consultaPartido.error,
  };
}
