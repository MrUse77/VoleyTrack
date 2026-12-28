// Lecturas públicas de partidos: listado con filtros, detalle, pizarra,
// estadísticas, equipos del partido y datos de inicio. Los tipos de la pizarra
// en vivo viven en pizarra.ts (solo tipado, sin dependencia en tiempo de
// ejecución).

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./http";
import type { EstadisticasPartidoDTO, PizarraEnVivoDTO } from "./pizarra";

export type EstadoPartido = "PROGRAMADO" | "EN_CURSO" | "FINALIZADO";

export type PartidoDTO = {
  id: string;
  equipoLocalId: string;
  equipoLocalNombre: string;
  equipoVisitanteId: string;
  equipoVisitanteNombre: string;
  fechaHora: string;
  estado: EstadoPartido;
};

export type DatosInicioPartidoDTO = {
  partidoId: string;
  equipoLocalNombre: string;
  equipoVisitanteNombre: string;
  cantSets: number;
  setsParaGanar: number;
  estado: EstadoPartido;
};

export type EquipoPartidoDTO = {
  id: string;
  nombre: string;
};

export type EquiposPartidoDTO = {
  local: EquipoPartidoDTO;
  visitante: EquipoPartidoDTO;
  setActual: number;
  puntosLocal: number;
  puntosVisitante: number;
};

export type FiltrosPartidos = {
  estado?: EstadoPartido;
  fecha?: string;
};

export async function listarPartidos(filtros: FiltrosPartidos = {}): Promise<PartidoDTO[]> {
  const respuesta = await apiClient.get<PartidoDTO[]>("/partidos", { params: filtros });
  return respuesta.data;
}

export async function obtenerPartido(partidoId: string): Promise<PartidoDTO> {
  const respuesta = await apiClient.get<PartidoDTO>(`/partidos/${partidoId}`);
  return respuesta.data;
}

export async function obtenerPizarra(partidoId: string): Promise<PizarraEnVivoDTO> {
  const respuesta = await apiClient.get<PizarraEnVivoDTO>(`/partidos/${partidoId}/pizarra`);
  return respuesta.data;
}

export async function obtenerEstadisticasPartido(
  partidoId: string,
): Promise<EstadisticasPartidoDTO> {
  const respuesta = await apiClient.get<EstadisticasPartidoDTO>(
    `/partidos/${partidoId}/estadisticas`,
  );
  return respuesta.data;
}

export async function obtenerEquiposPartido(partidoId: string): Promise<EquiposPartidoDTO> {
  const respuesta = await apiClient.get<EquiposPartidoDTO>(`/partidos/${partidoId}/equipos`);
  return respuesta.data;
}

export async function obtenerInicioPartido(partidoId: string): Promise<DatosInicioPartidoDTO> {
  const respuesta = await apiClient.get<DatosInicioPartidoDTO>(`/partidos/${partidoId}/inicio`);
  return respuesta.data;
}

export const clavesPartidos = {
  todas: (filtros: FiltrosPartidos = {}) => ["partidos", filtros.estado ?? null, filtros.fecha ?? null] as const,
  partido: (partidoId: string) => ["partidos", partidoId] as const,
  pizarra: (partidoId: string) => ["partidos", partidoId, "pizarra"] as const,
  estadisticas: (partidoId: string) => ["partidos", partidoId, "estadisticas"] as const,
  equipos: (partidoId: string) => ["partidos", partidoId, "equipos"] as const,
  inicio: (partidoId: string) => ["partidos", partidoId, "inicio"] as const,
};

export function usePartidos(filtros: FiltrosPartidos = {}) {
  return useQuery({
    queryKey: clavesPartidos.todas(filtros),
    queryFn: () => listarPartidos(filtros),
  });
}

export function usePartido(partidoId: string | undefined) {
  return useQuery({
    queryKey: clavesPartidos.partido(partidoId ?? ""),
    queryFn: () => obtenerPartido(partidoId as string),
    enabled: Boolean(partidoId),
  });
}

export function usePizarra(partidoId: string | undefined) {
  return useQuery({
    queryKey: clavesPartidos.pizarra(partidoId ?? ""),
    queryFn: () => obtenerPizarra(partidoId as string),
    enabled: Boolean(partidoId),
  });
}

/** La pizarra de varios partidos a la vez (récord por equipo en las listas
 * públicas): un pedido por partido finalizado. */
export function usePizarras(partidoIds: readonly string[]) {
  return useQueries({
    queries: partidoIds.map((partidoId) => ({
      queryKey: clavesPartidos.pizarra(partidoId),
      queryFn: () => obtenerPizarra(partidoId),
    })),
  });
}

export function useEstadisticasPartido(partidoId: string | undefined) {
  return useQuery({
    queryKey: clavesPartidos.estadisticas(partidoId ?? ""),
    queryFn: () => obtenerEstadisticasPartido(partidoId as string),
    enabled: Boolean(partidoId),
  });
}

export function useEquiposPartido(partidoId: string | undefined) {
  return useQuery({
    queryKey: clavesPartidos.equipos(partidoId ?? ""),
    queryFn: () => obtenerEquiposPartido(partidoId as string),
    enabled: Boolean(partidoId),
  });
}

export function useInicioPartido(partidoId: string | undefined) {
  return useQuery({
    queryKey: clavesPartidos.inicio(partidoId ?? ""),
    queryFn: () => obtenerInicioPartido(partidoId as string),
    enabled: Boolean(partidoId),
  });
}

// --- Escrituras de administración (M4.4). El backend no publica edición ni
// baja de partidos, así que la administración solo los lista y los crea.

export type CrearPartidoDTO = {
  equipoLocalId: string;
  equipoVisitanteId: string;
  /** Fecha y hora locales sin zona: "2026-03-15T20:30". */
  fechaHora: string;
  cantSets?: number;
};

export async function crearPartido(pedido: CrearPartidoDTO): Promise<PartidoDTO> {
  const respuesta = await apiClient.post<PartidoDTO>("/partidos", pedido);
  return respuesta.data;
}

export function useCrearPartido() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: crearPartido,
    onSuccess: () => client.invalidateQueries({ queryKey: ["partidos"] }),
  });
}
