// Cliente HTTP central de la capa api: base URL por entorno, Bearer automático
// mientras haya sesión y manejo global de 401 (limpia sesión + manejador
// registrado por la app, que en F4-2 redirige a /login).

import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import { limpiarSesion, marcarCambioObligatorio, obtenerToken } from "./session";
import type { ApiError } from "./types";

const RUTA_LOGIN = "/usuarios/login";
const RUTA_LOGOUT = "/usuarios/logout";
const MENSAJE_CAMBIO_OBLIGATORIO = "cambiar la contraseña";
const TIMEOUT_MS = 15_000;

export type ManejadorSesionExpirada = () => void;

let manejadorSesionExpirada: ManejadorSesionExpirada | null = null;
// 403 "Debe cambiar la contraseña": la sesión sigue válida (el backend solo
// bloquea mutaciones ajenas al cambio), así que no se limpia sino que se avisa
// a la app para llevar al usuario al cambio de contraseña.
let manejadorCambioObligatorio: ManejadorSesionExpirada | null = null;

export function setUnauthorizedHandler(manejador: ManejadorSesionExpirada | null): void {
  manejadorSesionExpirada = manejador;
}

export function setCambioObligatorioHandler(manejador: ManejadorSesionExpirada | null): void {
  manejadorCambioObligatorio = manejador;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api",
  timeout: TIMEOUT_MS,
});

apiClient.interceptors.request.use((config) => {
  const token = obtenerToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

apiClient.interceptors.response.use(
  (respuesta) => respuesta,
  (error: AxiosError) => {
    if (error.response?.status === 401 && !esPedidoLogin(error.config) && !esPedidoLogout(error.config)) {
      limpiarSesion();
      manejadorSesionExpirada?.();
    } else if (esCambioObligatorio(error)) {
      marcarCambioObligatorio();
      manejadorCambioObligatorio?.();
    }
    return Promise.reject(error);
  },
);

function esPedidoLogin(config?: AxiosRequestConfig): boolean {
  return Boolean(config?.url?.includes(RUTA_LOGIN));
}

function esPedidoLogout(config?: AxiosRequestConfig): boolean {
  return Boolean(config?.url?.includes(RUTA_LOGOUT));
}

function esCambioObligatorio(error: AxiosError): boolean {
  if (error.response?.status !== 403) return false;
  const datos = error.response.data as Partial<ApiError> | undefined;
  return typeof datos?.mensaje === "string" && datos.mensaje.includes(MENSAJE_CAMBIO_OBLIGATORIO);
}
