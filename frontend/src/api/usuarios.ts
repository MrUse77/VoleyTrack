// Alta de planilleros (RF-17, ADMIN): POST /usuarios/planilleros. El backend
// no publica listado ni edición del staff, así que la capa expone solo el
// alta; la respuesta trae la clave temporal de una sola vez.

import { useMutation } from "@tanstack/react-query";
import { apiClient } from "./http";

export type DatosPlanilleroDTO = {
  nombre: string;
  apellido: string;
  dni: string;
  telefono: string;
  email: string;
};

export type PlanilleroCreadoDTO = DatosPlanilleroDTO & {
  id: number;
  /** Clave temporal de un solo uso: se muestra una vez y obliga a cambiarla. */
  passwordTemporal: string;
};

export async function crearPlanillero(pedido: DatosPlanilleroDTO): Promise<PlanilleroCreadoDTO> {
  const respuesta = await apiClient.post<PlanilleroCreadoDTO>("/usuarios/planilleros", pedido);
  return respuesta.data;
}

// El staff no tiene consultas que refrescar: el backend sin listado deja la
// pantalla con su propio registro de la sesión.
export function useCrearPlanillero() {
  return useMutation({ mutationFn: crearPlanillero });
}
