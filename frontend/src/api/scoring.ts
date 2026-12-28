// Flujo de planilla (M4.5): preparación del partido (crear set, alineaciones,
// saque inicial, inicio) y anotación (opciones de punto, confirmar punto,
// sustituciones). Las mutaciones invalidan las consultas de partidos (pizarra,
// estadísticas, equipos) para que las vistas sin enlace en vivo se refresquen.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "./http";

/** Los fundamentos del dominio del backend (TipoFundamento). El cuerpo de
 * confirmar punto viaja como el nombre del enum. */
export type Fundamento =
  | "SAQUE"
  | "ATAQUE"
  | "BLOQUEO"
  | "DEFENSA"
  | "RECEPCION"
  | "ERROR_NO_FORZADO"
  | "ERROR_SAQUE";

export const FUNDAMENTOS: readonly Fundamento[] = [
  "SAQUE",
  "ATAQUE",
  "BLOQUEO",
  "DEFENSA",
  "RECEPCION",
  "ERROR_NO_FORZADO",
  "ERROR_SAQUE",
];

const ETIQUETAS_FUNDAMENTO: Record<Fundamento, string> = {
  SAQUE: "Saque",
  ATAQUE: "Ataque",
  BLOQUEO: "Bloqueo",
  DEFENSA: "Defensa",
  RECEPCION: "Recepción",
  ERROR_NO_FORZADO: "Error no forzado",
  ERROR_SAQUE: "Error de saque",
};

/** Etiqueta del diseño para el nombre del enum; el valor desconocido se
 * devuelve tal cual para no inventar palabras. */
export function etiquetaFundamento(fundamento: string): string {
  return ETIQUETAS_FUNDAMENTO[fundamento as Fundamento] ?? fundamento;
}

export function esFundamentoValido(valor: string): valor is Fundamento {
  return FUNDAMENTOS.includes(valor as Fundamento);
}

/** Posiciones de cancha que acepta la alineación (1 a 6), en el orden de la
 * rotación que muestra el diseño: delanteras 4-3-2, zagueras 5-6-1. */
export const POSICIONES_CANCHA: readonly { value: number; label: string; descripcion: string }[] = [
  { value: 4, label: "Posición 4", descripcion: "Delantera izquierda" },
  { value: 3, label: "Posición 3", descripcion: "Delantera central" },
  { value: 2, label: "Posición 2", descripcion: "Delantera derecha" },
  { value: 5, label: "Posición 5", descripcion: "Defensa izquierda" },
  { value: 6, label: "Posición 6", descripcion: "Defensa central" },
  { value: 1, label: "Posición 1", descripcion: "Defensa derecha" },
];

/** Posición de cancha con su número, para los rótulos de la preparación. */
export function etiquetaPosicionCancha(posicion: number): string {
  return `Posición ${posicion}`;
}

export type InicioSetDTO = {
  setId: string;
  numeroSet: number;
  esTieBreak: boolean;
  limitePuntos: number;
};

/** Titular con su posición de cancha: el cuerpo de guardar alineación. */
export type JugadorEnPosicion = {
  jugadorId: string;
  posicionEnCancha: number;
};

export type AlineacionPreviewDTO = {
  equipoId: string;
  equipoNombre: string;
  jugadores: {
    jugadorId: string;
    nombre: string;
    apellido: string;
    dorsal: number;
    posicionEnCancha: number;
    esTitular: boolean;
  }[];
};

export type JugadorOpcionDTO = {
  id: string;
  nombre: string;
  apellido: string;
  dorsal: number;
  enCancha: boolean;
};

export type OpcionesPuntoDTO = {
  equipoId: string;
  equipoNombre: string;
  jugadores: JugadorOpcionDTO[];
  Fundamentos: string[];
};

export type ConfirmacionDTO = {
  mensaje: string;
};

export type PedidoPunto = {
  equipoId: string;
  jugadorId: string;
  fundamento: Fundamento;
};

export type PedidoSustitucion = {
  equipoId: string;
  jugadorSaleId: string;
  jugadorEntraId: string;
};

export type SustitucionRegistradaDTO = {
  id: string;
  equipoId: string;
  jugadorSaleId: string;
  jugadorEntraId: string;
  tipo: string;
  cambiosRestantes: number;
};

export const clavesScoring = {
  opciones: (setId: string, equipoId: string) => ["scoring", "opciones", setId, equipoId] as const,
};

// --- Consultas ---

export async function cargarOpcionesPunto(setId: string, equipoId: string): Promise<OpcionesPuntoDTO> {
  const respuesta = await apiClient.get<OpcionesPuntoDTO>(
    `/sets/${setId}/equipos/${equipoId}/opciones-punto`,
  );
  return respuesta.data;
}

export function useOpcionesPunto(setId: string | undefined, equipoId: string | undefined) {
  return useQuery({
    queryKey: clavesScoring.opciones(setId ?? "", equipoId ?? ""),
    queryFn: () => cargarOpcionesPunto(setId as string, equipoId as string),
    enabled: Boolean(setId && equipoId),
  });
}

// --- Preparación (RF-7 a RF-9) ---

export async function crearSet(partidoId: string): Promise<InicioSetDTO> {
  const respuesta = await apiClient.post<InicioSetDTO>(`/partidos/${partidoId}/sets`);
  return respuesta.data;
}

export async function guardarAlineacion(
  partidoId: string,
  setId: string,
  equipoId: string,
  titulares: JugadorEnPosicion[],
): Promise<AlineacionPreviewDTO> {
  const respuesta = await apiClient.put<AlineacionPreviewDTO>(
    `/partidos/${partidoId}/sets/${setId}/alineacion`,
    titulares,
    { params: { equipoId } },
  );
  return respuesta.data;
}

export async function seleccionarSaqueInicial(
  partidoId: string,
  setId: string,
  equipoId: string,
): Promise<void> {
  await apiClient.post(`/partidos/${partidoId}/sets/${setId}/saque-inicial`, { equipoId });
}

export async function confirmarInicioPartido(
  partidoId: string,
  setId: string,
): Promise<ConfirmacionDTO> {
  const respuesta = await apiClient.post<ConfirmacionDTO>(`/partidos/${partidoId}/inicio`, {
    setId,
  });
  return respuesta.data;
}

// --- Anotación (RF-10, RF-12) ---

export async function confirmarPunto(
  partidoId: string,
  pedido: PedidoPunto,
): Promise<ConfirmacionDTO> {
  const respuesta = await apiClient.post<ConfirmacionDTO>(
    `/partidos/${partidoId}/confirmar-punto`,
    pedido,
  );
  return respuesta.data;
}

export async function registrarSustitucion(
  partidoId: string,
  setId: string,
  pedido: PedidoSustitucion,
): Promise<SustitucionRegistradaDTO> {
  const respuesta = await apiClient.post<SustitucionRegistradaDTO>(
    `/partidos/${partidoId}/sets/${setId}/sustituciones`,
    pedido,
  );
  return respuesta.data;
}

// --- Mutaciones con refresco de consultas ---

/** Las escrituras de la planilla mueven la pizarra, las estadísticas y el
 * listado: se invalida la raíz "partidos" y las opciones de punto derivadas. */
function useMutacionScoring<TVariables, TDato>(
  mutacion: (variables: TVariables) => Promise<TDato>,
): ReturnType<typeof useMutation<TDato, Error, TVariables>> {
  const client = useQueryClient();
  return useMutation<TDato, Error, TVariables>({
    mutationFn: mutacion,
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["partidos"] });
      client.invalidateQueries({ queryKey: ["scoring"] });
    },
  });
}

export function useCrearSet() {
  return useMutacionScoring((variables: { partidoId: string }) => crearSet(variables.partidoId));
}

export function useGuardarAlineacion() {
  return useMutacionScoring((variables: {
    partidoId: string;
    setId: string;
    equipoId: string;
    titulares: JugadorEnPosicion[];
  }) => guardarAlineacion(variables.partidoId, variables.setId, variables.equipoId, variables.titulares));
}

export function useSeleccionarSaqueInicial() {
  return useMutacionScoring((variables: { partidoId: string; setId: string; equipoId: string }) =>
    seleccionarSaqueInicial(variables.partidoId, variables.setId, variables.equipoId));
}

export function useIniciarPartido() {
  return useMutacionScoring((variables: { partidoId: string; setId: string }) =>
    confirmarInicioPartido(variables.partidoId, variables.setId));
}

export function useConfirmarPunto() {
  return useMutacionScoring((variables: { partidoId: string; pedido: PedidoPunto }) =>
    confirmarPunto(variables.partidoId, variables.pedido));
}

export function useRegistrarSustitucion() {
  return useMutacionScoring((variables: {
    partidoId: string;
    setId: string;
    pedido: PedidoSustitucion;
  }) => registrarSustitucion(variables.partidoId, variables.setId, variables.pedido));
}
