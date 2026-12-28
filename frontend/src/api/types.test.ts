import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import { extraerMensaje } from "./types";

function errorConDatos(datos: unknown): AxiosError {
  const respuesta = {
    data: datos,
    status: 401,
    statusText: "Unauthorized",
    headers: {},
    config: {},
  } as unknown as AxiosResponse;
  return new AxiosError("Fallo de red", "ERR_BAD_REQUEST", undefined, undefined, respuesta);
}

describe("extraerMensaje", () => {
  it("usa el mensaje del cuerpo del backend", () => {
    const error = errorConDatos({
      status: 401,
      error: "Unauthorized",
      mensaje: "Credenciales incorrectas",
    });
    expect(extraerMensaje(error)).toBe("Credenciales incorrectas");
  });

  it("cae al campo error cuando no hay mensaje", () => {
    expect(extraerMensaje(errorConDatos({ error: "Not Found" }))).toBe("Not Found");
  });

  it("usa el message de errores comunes", () => {
    expect(extraerMensaje(new Error("fallo propio"))).toBe("fallo propio");
  });

  it("usa el mensaje por defecto ante errores desconocidos", () => {
    expect(extraerMensaje("raro")).toBe("Ocurrió un error inesperado.");
    expect(extraerMensaje(undefined, "Intentalo de nuevo")).toBe("Intentalo de nuevo");
  });
});
