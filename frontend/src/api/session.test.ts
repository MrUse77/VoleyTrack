// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  crearSesion,
  decodificarRol,
  guardarSesion,
  limpiarSesion,
  marcarCambioObligatorio,
  obtenerSesion,
  obtenerToken,
} from "./session";

const CLAVE_SESION = "voleytrack.sesion";

function crearJwt(carga: Record<string, unknown>): string {
  const codificar = (valor: string) =>
    btoa(valor).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${codificar(JSON.stringify({ alg: "HS256" }))}.${codificar(JSON.stringify(carga))}.firma`;
}

const TOKEN_PLANILLERO = crearJwt({ sub: "7", rol: "PLANILLERO", ver: 1 });
const TOKEN_ADMIN = crearJwt({ sub: "1", rol: "ADMIN", ver: 0 });

describe("sesión", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    limpiarSesion();
  });

  it("decodifica el rol del payload del JWT", () => {
    expect(decodificarRol(TOKEN_PLANILLERO)).toBe("PLANILLERO");
    expect(decodificarRol(TOKEN_ADMIN)).toBe("ADMIN");
  });

  it("devuelve null con tokens inválidos o sin rol conocido", () => {
    expect(decodificarRol("sin-puntos")).toBeNull();
    expect(decodificarRol("abc.def")).toBeNull();
    expect(decodificarRol(crearJwt({ rol: "SIN_ROL" }))).toBeNull();
    expect(decodificarRol("aa.bb.cc")).toBeNull();
  });

  it("crea la sesión decodificando el rol del token", () => {
    expect(crearSesion(TOKEN_ADMIN, true)).toEqual({
      token: TOKEN_ADMIN,
      rol: "ADMIN",
      debeCambiarPassword: true,
    });
    expect(crearSesion("token-roto", false)).toBeNull();
  });

  it("guarda, lee y borra la sesión en sessionStorage", () => {
    const sesion = crearSesion(TOKEN_PLANILLERO, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    expect(obtenerSesion()).toEqual(sesion);
    expect(obtenerToken()).toBe(TOKEN_PLANILLERO);
    expect(window.sessionStorage.getItem(CLAVE_SESION)).toBe(JSON.stringify(sesion));

    limpiarSesion();
    expect(obtenerSesion()).toBeNull();
    expect(obtenerToken()).toBeNull();
    expect(window.sessionStorage.getItem(CLAVE_SESION)).toBeNull();
  });

  it("descarta y limpia contenido corrupto", () => {
    window.sessionStorage.setItem(CLAVE_SESION, "{no-es-json");
    expect(obtenerSesion()).toBeNull();
    expect(window.sessionStorage.getItem(CLAVE_SESION)).toBeNull();
  });

  it("descarta sesiones con forma inválida", () => {
    window.sessionStorage.setItem(CLAVE_SESION, JSON.stringify({ token: 42 }));
    expect(obtenerSesion()).toBeNull();
    window.sessionStorage.setItem(
      CLAVE_SESION,
      JSON.stringify({ token: TOKEN_ADMIN, rol: "OTRO", debeCambiarPassword: false }),
    );
    expect(obtenerSesion()).toBeNull();
  });

  it("degrada sin errores si sessionStorage no está disponible", () => {
    vi.stubGlobal("window", {} as typeof window);

    expect(() =>
      guardarSesion({ token: TOKEN_ADMIN, rol: "ADMIN", debeCambiarPassword: false }),
    ).not.toThrow();
    expect(obtenerSesion()).toBeNull();
    expect(obtenerToken()).toBeNull();
    expect(() => limpiarSesion()).not.toThrow();
  });

  it("marcarCambioObligatorio activa el flag de la sesión guardada", () => {
    const sesion = crearSesion(TOKEN_ADMIN, false);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    marcarCambioObligatorio();

    expect(obtenerSesion()).toEqual({ ...sesion, debeCambiarPassword: true });
  });

  it("marcarCambioObligatorio no cambia nada sin sesión o con el flag ya puesto", () => {
    marcarCambioObligatorio();
    expect(obtenerSesion()).toBeNull();

    const sesion = crearSesion(TOKEN_ADMIN, true);
    expect(sesion).not.toBeNull();
    guardarSesion(sesion!);

    marcarCambioObligatorio();

    expect(obtenerSesion()).toEqual(sesion);
  });

  it("rechaza tokens con claim exp expirado y limpia la sesión guardada", () => {
    const expirado = crearJwt({
      sub: "1",
      rol: "ADMIN",
      ver: 0,
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    expect(crearSesion(expirado, false)).toBeNull();

    guardarSesion({ token: expirado, rol: "ADMIN", debeCambiarPassword: false });
    expect(obtenerSesion()).toBeNull();
    expect(window.sessionStorage.getItem(CLAVE_SESION)).toBeNull();
  });

  it("acepta tokens con exp futuro y tokens sin exp", () => {
    const vigente = crearJwt({
      sub: "1",
      rol: "ADMIN",
      ver: 0,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    expect(crearSesion(vigente, false)).toEqual({
      token: vigente,
      rol: "ADMIN",
      debeCambiarPassword: false,
    });
    expect(crearSesion(TOKEN_ADMIN, false)).toEqual({
      token: TOKEN_ADMIN,
      rol: "ADMIN",
      debeCambiarPassword: false,
    });
  });
});
