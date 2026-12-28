// Cliente HTTP central de la capa api: base URL por entorno, Bearer automático
// mientras haya sesión y manejo global de 401 (limpia sesión + manejador
// registrado por la app, que en F4-2 redirige a /login).

import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import { limpiarSesion, obtenerToken } from "./session";

const RUTA_LOGIN = "/usuarios/login";

export type ManejadorSesionExpirada = () => void;

let manejadorSesionExpirada: ManejadorSesionExpirada | null = null;

export function setUnauthorizedHandler(manejador: ManejadorSesionExpirada | null): void {
  manejadorSesionExpirada = manejador;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api",
});

apiClient.interceptors.request.use((config) => {
  const token = obtenerToken();
  if (token) config.headers.set("Authorization", `Bearer ${token}`);
  return config;
});

apiClient.interceptors.response.use(
  (respuesta) => respuesta,
  (error: AxiosError) => {
    if (error.response?.status === 401 && !esPedidoLogin(error.config)) {
      limpiarSesion();
      manejadorSesionExpirada?.();
    }
    return Promise.reject(error);
  },
);

function esPedidoLogin(config?: AxiosRequestConfig): boolean {
  return Boolean(config?.url?.includes(RUTA_LOGIN));
}
