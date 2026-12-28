// Catálogo público de equipos y su plantel (lecturas de GET /api/equipos y
// GET /api/equipos/{id}/jugadores). El dorsal y la posición viven en la
// membresía del plantel, no en el jugador.

import { useQueries, useQuery } from "@tanstack/react-query";
import { apiClient } from "./http";

export type EquipoDTO = {
  id: string;
  nombreClub: string;
  entrenador: string | null;
  activo: boolean;
};

export type MiembroPlantelDTO = {
  id: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
  posicion: string;
  dorsal: number;
  activo: boolean;
};

export async function listarEquipos(): Promise<EquipoDTO[]> {
  const respuesta = await apiClient.get<EquipoDTO[]>("/equipos");
  return respuesta.data;
}

export async function obtenerEquipo(equipoId: string): Promise<EquipoDTO> {
  const respuesta = await apiClient.get<EquipoDTO>(`/equipos/${equipoId}`);
  return respuesta.data;
}

export async function listarPlantel(equipoId: string): Promise<MiembroPlantelDTO[]> {
  const respuesta = await apiClient.get<MiembroPlantelDTO[]>(`/equipos/${equipoId}/jugadores`);
  return respuesta.data;
}

export const clavesEquipos = {
  todas: ["equipos"] as const,
  equipo: (equipoId: string) => ["equipos", equipoId] as const,
  plantel: (equipoId: string) => ["equipos", equipoId, "plantel"] as const,
};

export function useEquipos() {
  return useQuery({ queryKey: clavesEquipos.todas, queryFn: listarEquipos });
}

export function useEquipo(equipoId: string | undefined) {
  return useQuery({
    queryKey: clavesEquipos.equipo(equipoId ?? ""),
    queryFn: () => obtenerEquipo(equipoId as string),
    enabled: Boolean(equipoId),
  });
}

export function usePlantel(equipoId: string | undefined) {
  return useQuery({
    queryKey: clavesEquipos.plantel(equipoId ?? ""),
    queryFn: () => listarPlantel(equipoId as string),
    enabled: Boolean(equipoId),
  });
}

/** El plantel de varios equipos a la vez (membresías para listados y fichas). */
export function usePlanteles(equipoIds: readonly string[]) {
  return useQueries({
    queries: equipoIds.map((equipoId) => ({
      queryKey: clavesEquipos.plantel(equipoId),
      queryFn: () => listarPlantel(equipoId),
    })),
  });
}
