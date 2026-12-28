// Catálogo público de equipos y su plantel (lecturas de GET /api/equipos y
// GET /api/equipos/{id}/jugadores). El dorsal y la posición viven en la
// membresía del plantel, no en el jugador.

import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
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

// --- Escrituras de administración (M4.4): el dominio del backend valida las
// reglas (dorsal repetido, posición desconocida, nombre duplicado) y la UI
// solo muestra su mensaje con extraerMensaje.

/** Posiciones que el backend acepta (dominio Posicion). */
export type PosicionJugador = "ARMADOR" | "PUNTA_RECEPTOR" | "OPUESTO" | "CENTRAL" | "LIBERO";

/** Las posiciones con su etiqueta, en el orden del diseño. */
export const posiciones: readonly { value: PosicionJugador; label: string }[] = [
  { value: "ARMADOR", label: "Armador" },
  { value: "PUNTA_RECEPTOR", label: "Punta receptor" },
  { value: "OPUESTO", label: "Opuesto" },
  { value: "CENTRAL", label: "Central" },
  { value: "LIBERO", label: "Líbero" },
];

export function etiquetaPosicion(posicion: string): string {
  return posiciones.find((item) => item.value === posicion)?.label ?? posicion;
}

export type CrearJugadorEnEquipoDTO = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
  posicion: PosicionJugador;
  dorsal: number;
};

/** CU-08: el equipo y sus jugadores se crean en una sola operación. El
 * backend acepta el listado vacío, así que un equipo puede nacer sin plantel
 * y completarse después desde la pestaña Plantel. */
export type CrearEquipoDTO = {
  nombreClub: string;
  entrenador: string | null;
  jugadores: CrearJugadorEnEquipoDTO[];
};

export type EditarEquipoDTO = {
  nombreClub: string;
  entrenador: string | null;
};

export type AsignarJugadorDTO = {
  jugadorId: string;
  dorsal: number;
  posicion: PosicionJugador;
};

export type EditarMiembroDTO = {
  dorsal: number;
  posicion: PosicionJugador;
};

export async function crearEquipo(pedido: CrearEquipoDTO): Promise<EquipoDTO> {
  const respuesta = await apiClient.post<EquipoDTO>("/equipos", pedido);
  return respuesta.data;
}

export async function editarEquipo(equipoId: string, pedido: EditarEquipoDTO): Promise<EquipoDTO> {
  const respuesta = await apiClient.put<EquipoDTO>(`/equipos/${equipoId}`, pedido);
  return respuesta.data;
}

export async function eliminarEquipo(equipoId: string): Promise<void> {
  await apiClient.delete(`/equipos/${equipoId}`);
}

export async function asignarJugador(equipoId: string, pedido: AsignarJugadorDTO): Promise<MiembroPlantelDTO> {
  const respuesta = await apiClient.post<MiembroPlantelDTO>(`/equipos/${equipoId}/jugadores`, pedido);
  return respuesta.data;
}

export async function editarMiembro(
  equipoId: string,
  jugadorId: string,
  pedido: EditarMiembroDTO,
): Promise<MiembroPlantelDTO> {
  const respuesta = await apiClient.put<MiembroPlantelDTO>(
    `/equipos/${equipoId}/jugadores/${jugadorId}`,
    pedido,
  );
  return respuesta.data;
}

export async function desasignarJugador(equipoId: string, jugadorId: string): Promise<void> {
  await apiClient.delete(`/equipos/${equipoId}/jugadores/${jugadorId}`);
}

// Las claves con prefijo ("equipos", "jugadores", "partidos") se invalidan en
// bloque: el detalle, el plantel y las proyecciones que copian nombres
// (listados de partidos) se refrescan juntos.
function invalidar(
  client: ReturnType<typeof useQueryClient>,
  claves: ReadonlyArray<readonly unknown[]>,
): void {
  for (const clave of claves) client.invalidateQueries({ queryKey: [...clave] });
}

export function useCrearEquipo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: crearEquipo,
    onSuccess: () => invalidar(client, [["equipos"], ["jugadores"], ["partidos"]]),
  });
}

export function useEditarEquipo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ equipoId, pedido }: { equipoId: string; pedido: EditarEquipoDTO }) =>
      editarEquipo(equipoId, pedido),
    onSuccess: () => invalidar(client, [["equipos"], ["partidos"]]),
  });
}

export function useEliminarEquipo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: eliminarEquipo,
    onSuccess: () => invalidar(client, [["equipos"], ["partidos"], ["jugadores"]]),
  });
}

export function useAsignarJugador(equipoId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (pedido: AsignarJugadorDTO) => asignarJugador(equipoId, pedido),
    onSuccess: () => invalidar(client, [["equipos"], ["partidos"]]),
  });
}

export function useEditarMiembro(equipoId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ jugadorId, pedido }: { jugadorId: string; pedido: EditarMiembroDTO }) =>
      editarMiembro(equipoId, jugadorId, pedido),
    onSuccess: () => invalidar(client, [["equipos"], ["partidos"]]),
  });
}

export function useDesasignarJugador(equipoId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (jugadorId: string) => desasignarJugador(equipoId, jugadorId),
    onSuccess: () => invalidar(client, [["equipos"], ["partidos"]]),
  });
}
