// @vitest-environment jsdom
import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient, setCambioObligatorioHandler, setUnauthorizedHandler } from "./http";
import { crearSesion, guardarSesion, limpiarSesion, obtenerSesion } from "./session";

function adaptadorConDatos(estado: number, datos: unknown): AxiosAdapter {
  return (config: InternalAxiosRequestConfig) => {
    const respuesta = {
      data: datos,
      status: estado,
      statusText: "Respuesta",
      headers: {},
      config,
    } as AxiosResponse;
    if (estado >= 200 && estado < 300) return Promise.resolve(respuesta);
    return Promise.reject(
      new AxiosError("Fallo", "ERR_BAD_REQUEST", config, undefined, respuesta),
    );
  };
}

function crearJwt(carga: Record<string, unknown>): string {
  const codificar = (valor: string) =>
    btoa(valor).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${codificar(JSON.stringify({ alg: "HS256" }))}.${codificar(JSON.stringify(carga))}.firma`;
}

const TOKEN = crearJwt({ sub: "7", rol: "PLANILLERO", ver: 1 });

const autorizaciones: (string | null)[] = [];

function adaptadorDeEstado(estado: number): AxiosAdapter {
  return (config: InternalAxiosRequestConfig) => {
    const respuesta = {
      data: { mensaje: "respuesta" },
      status: estado,
      statusText: "Respuesta",
      headers: {},
      config,
    } as AxiosResponse;
    // Los adaptadores propios deben emular settle: solo 2xx resuelve.
    if (estado >= 200 && estado < 300) return Promise.resolve(respuesta);
    return Promise.reject(
      new AxiosError("Fallo de red", "ERR_BAD_REQUEST", config, undefined, respuesta),
    );
  };
}

function adaptadorCapturador(): AxiosAdapter {
  return (config: InternalAxiosRequestConfig) => {
    const encabezado = config.headers.get("Authorization");
    autorizaciones.push(typeof encabezado === "string" ? encabezado : null);
    return Promise.resolve({
      data: "ok",
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    } as AxiosResponse);
  };
}

describe("cliente http", () => {
  afterEach(() => {
    limpiarSesion();
    setUnauthorizedHandler(null);
    setCambioObligatorioHandler(null);
    autorizaciones.length = 0;
  });

  it("usa la base URL por defecto /api y un timeout configurado", () => {
    expect(apiClient.defaults.baseURL).toBe("/api");
    expect(apiClient.defaults.timeout).toBe(15_000);
  });

  it("agrega el encabezado Authorization cuando hay sesión", async () => {
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await apiClient.get("/equipos", { adapter: adaptadorCapturador() });
    expect(autorizaciones).toEqual([`Bearer ${TOKEN}`]);
  });

  it("no agrega el encabezado sin sesión", async () => {
    await apiClient.get("/equipos", { adapter: adaptadorCapturador() });
    expect(autorizaciones).toEqual([null]);
  });

  it("con 401 fuera del login limpia la sesión y avisa al manejador", async () => {
    const manejador = vi.fn();
    setUnauthorizedHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.get("/equipos", { adapter: adaptadorDeEstado(401) }),
    ).rejects.toThrow();

    expect(obtenerSesion()).toBeNull();
    expect(manejador).toHaveBeenCalledTimes(1);
  });

  it("con 401 del login conserva la sesión y no avisa al manejador", async () => {
    const manejador = vi.fn();
    setUnauthorizedHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.post("/usuarios/login", {}, { adapter: adaptadorDeEstado(401) }),
    ).rejects.toThrow();

    expect(obtenerSesion()).toEqual(sesion);
    expect(manejador).not.toHaveBeenCalled();
  });

  it("con 401 del logout no dispara el manejador global de sesión expirada", async () => {
    const manejador = vi.fn();
    setUnauthorizedHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.post("/usuarios/logout", {}, { adapter: adaptadorDeEstado(401) }),
    ).rejects.toThrow();

    expect(manejador).not.toHaveBeenCalled();
  });

  it("con otros errores de estado no toca la sesión ni el manejador", async () => {
    const manejador = vi.fn();
    setUnauthorizedHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.post("/equipos", {}, { adapter: adaptadorDeEstado(409) }),
    ).rejects.toThrow();

    expect(obtenerSesion()).toEqual(sesion);
    expect(manejador).not.toHaveBeenCalled();
  });

  it("con 403 de cambio obligatorio marca la sesión y avisa a su manejador", async () => {
    const manejador = vi.fn();
    setCambioObligatorioHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.post(
        "/partidos",
        {},
        { adapter: adaptadorConDatos(403, { mensaje: "Debe cambiar la contraseña" }) },
      ),
    ).rejects.toThrow();

    // El 403 no invalida la sesión: solo el cambio de contraseña pendiente.
    expect(obtenerSesion()?.debeCambiarPassword).toBe(true);
    expect(manejador).toHaveBeenCalledTimes(1);
  });

  it("con 403 de rol no toca la sesión ni el manejador de cambio", async () => {
    const manejador = vi.fn();
    setCambioObligatorioHandler(manejador);
    const sesion = crearSesion(TOKEN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    await expect(
      apiClient.post(
        "/partidos",
        {},
        { adapter: adaptadorConDatos(403, { mensaje: "No autorizado" }) },
      ),
    ).rejects.toThrow();

    expect(obtenerSesion()).toEqual(sesion);
    expect(manejador).not.toHaveBeenCalled();
  });
});
