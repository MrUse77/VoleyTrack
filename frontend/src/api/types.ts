// Tipos y utilidades de error compartidos por los módulos de la capa api.
// El backend responde errores con { status, error, mensaje } (ApiError de
// ApiExceptionHandler); `mensaje` es el texto pensado para la UI.

import { isAxiosError } from "axios";

export type ApiError = {
  status: number;
  error: string;
  mensaje: string;
};

const MENSAJE_POR_DEFECTO = "Ocurrió un error inesperado.";

export function extraerMensaje(
  error: unknown,
  mensajePorDefecto: string = MENSAJE_POR_DEFECTO,
): string {
  if (isAxiosError(error)) {
    const datos = error.response?.data as Partial<ApiError> | undefined;
    if (typeof datos?.mensaje === "string" && datos.mensaje) return datos.mensaje;
    if (typeof datos?.error === "string" && datos.error) return datos.error;
  }
  if (error instanceof Error && error.message) return error.message;
  return mensajePorDefecto;
}
