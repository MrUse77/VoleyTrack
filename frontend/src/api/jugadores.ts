// Catálogo público de jugadores (GET /api/jugadores). El backend no expone
// equipo ni dorsal en el listado: esas pertenencias se obtienen del plantel de
// cada equipo (ver equipos.ts).

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./http";

export type JugadorDTO = {
  id: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
  activo: boolean;
};

export async function listarJugadores(): Promise<JugadorDTO[]> {
  const respuesta = await apiClient.get<JugadorDTO[]>("/jugadores");
  return respuesta.data;
}

export async function obtenerJugador(jugadorId: string): Promise<JugadorDTO> {
  const respuesta = await apiClient.get<JugadorDTO>(`/jugadores/${jugadorId}`);
  return respuesta.data;
}

export const clavesJugadores = {
  todos: ["jugadores"] as const,
  jugador: (jugadorId: string) => ["jugadores", jugadorId] as const,
};

export function useJugadores() {
  return useQuery({ queryKey: clavesJugadores.todos, queryFn: listarJugadores });
}

export function useJugador(jugadorId: string | undefined) {
  return useQuery({
    queryKey: clavesJugadores.jugador(jugadorId ?? ""),
    queryFn: () => obtenerJugador(jugadorId as string),
    enabled: Boolean(jugadorId),
  });
}

// --- Escrituras de administración (M4.4). El jugador de la capa de datos es
// identidad pura: sin posición ni dorsal (esos pertenecen a la membresía de
// cada equipo, see equipos.ts). La asignación a un equipo vive en la pestaña
// Plantel del equipo.

export type CrearJugadorDTO = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
};

export type EditarJugadorDTO = {
  nombre: string;
  apellido: string;
  fechaNacimiento: string;
};

export async function crearJugador(pedido: CrearJugadorDTO): Promise<JugadorDTO> {
  const respuesta = await apiClient.post<JugadorDTO>("/jugadores", pedido);
  return respuesta.data;
}

export async function editarJugador(jugadorId: string, pedido: EditarJugadorDTO): Promise<JugadorDTO> {
  const respuesta = await apiClient.put<JugadorDTO>(`/jugadores/${jugadorId}`, pedido);
  return respuesta.data;
}

export async function eliminarJugador(jugadorId: string): Promise<void> {
  await apiClient.delete(`/jugadores/${jugadorId}`);
}

// Las membresías copian el nombre y el apellido del jugador: al cambiar la
// identidad conviene refrescar también las proyecciones de los equipos.
function invalidar(
  client: ReturnType<typeof useQueryClient>,
  claves: ReadonlyArray<readonly unknown[]>,
): void {
  for (const clave of claves) client.invalidateQueries({ queryKey: [...clave] });
}

export function useCrearJugador() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: crearJugador,
    onSuccess: () => invalidar(client, [["jugadores"], ["equipos"]]),
  });
}

export function useEditarJugador() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ jugadorId, pedido }: { jugadorId: string; pedido: EditarJugadorDTO }) =>
      editarJugador(jugadorId, pedido),
    onSuccess: () => invalidar(client, [["jugadores"], ["equipos"]]),
  });
}

export function useEliminarJugador() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: eliminarJugador,
    onSuccess: () => invalidar(client, [["jugadores"], ["equipos"]]),
  });
}
