// Catálogo público de jugadores (GET /api/jugadores). El backend no expone
// equipo ni dorsal en el listado: esas pertenencias se obtienen del plantel de
// cada equipo (ver equipos.ts).

import { useQuery } from "@tanstack/react-query";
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
