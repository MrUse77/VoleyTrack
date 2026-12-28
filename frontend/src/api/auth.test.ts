// @vitest-environment jsdom
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./http";
import { queryClient } from "./queryClient";
import {
	cambiarPassword,
	cerrarSesion,
	iniciarSesion,
	type CredencialesCambio,
} from "./auth";
import { extraerMensaje } from "./types";
import { crearSesion, guardarSesion, limpiarSesion, obtenerSesion } from "./session";

function crearJwt(carga: Record<string, unknown>): string {
	const codificar = (valor: string) =>
		btoa(valor).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	return `${codificar(JSON.stringify({ alg: "HS256" }))}.${codificar(JSON.stringify(carga))}.firma`;
}

const JWT_PLANILLERO = crearJwt({ sub: "7", rol: "PLANILLERO", ver: 1 });

// Los pedidos se emulan espiando la instancia de axios: la respuesta simulada
// pasa por las mismas promesas que consumen los funciones del servicio.
function respuesta(estado: number, datos: unknown): AxiosResponse {
	return {
		data: datos,
		status: estado,
		statusText: "Respuesta",
		headers: {},
		config: {} as InternalAxiosRequestConfig,
	} as AxiosResponse;
}

function rechazo(estado: number, mensaje: string): AxiosError {
	const datos = { status: estado, error: "Error", mensaje };
	return new AxiosError(
		"Solicitud rechazada",
		"ERR_BAD_REQUEST",
		{} as InternalAxiosRequestConfig,
		undefined,
		respuesta(estado, datos),
	);
}

const credenciales = { email: "planillero@voleytrack.com", password: "secreto" };

describe("servicio de autenticación", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		limpiarSesion();
	});

	it("iniciarSesion envía las credenciales a /usuarios/login y guarda la sesión", async () => {
		const post = vi
			.spyOn(apiClient, "post")
			.mockResolvedValue(respuesta(200, { jwt: JWT_PLANILLERO, debeCambiarPassword: true }));

		const sesion = await iniciarSesion(credenciales);

		expect(post).toHaveBeenCalledWith("/usuarios/login", {
			email: credenciales.email,
			password: credenciales.password,
		});
		expect(sesion).toEqual({
			token: JWT_PLANILLERO,
			rol: "PLANILLERO",
			debeCambiarPassword: true,
		});
		expect(obtenerSesion()).toEqual(sesion);
	});

	it("iniciarSesion propaga el mensaje del backend con credenciales incorrectas", async () => {
		vi.spyOn(apiClient, "post").mockRejectedValue(rechazo(401, "Credenciales incorrectas"));

		const error = await iniciarSesion(credenciales).catch((causa: unknown) => causa);

		expect(extraerMensaje(error)).toBe("Credenciales incorrectas");
		expect(obtenerSesion()).toBeNull();
	});

	it("iniciarSesion falla cuando el JWT no trae un rol conocido", async () => {
		vi.spyOn(apiClient, "post").mockResolvedValue(
			respuesta(200, { jwt: crearJwt({ sub: "7", ver: 1 }), debeCambiarPassword: false }),
		);

		await expect(iniciarSesion(credenciales)).rejects.toThrow(
			"No se pudo interpretar la sesión devuelta.",
		);

		expect(obtenerSesion()).toBeNull();
	});

	it("cerrarSesion hace el pedido de logout, limpia la sesión local y vacía la caché", async () => {
		const sesion = crearSesion(JWT_PLANILLERO, false);
		expect(sesion).not.toBeNull();
		guardarSesion(sesion!);
		const post = vi.spyOn(apiClient, "post").mockResolvedValue(respuesta(204, null));
		const clear = vi.spyOn(queryClient, "clear");

		await cerrarSesion();

		expect(post).toHaveBeenCalledWith("/usuarios/logout");
		expect(obtenerSesion()).toBeNull();
		expect(clear).toHaveBeenCalledTimes(1);
	});

	it("cerrarSesion limpia la sesión local y vacía la caché aunque el pedido falle", async () => {
		const sesion = crearSesion(JWT_PLANILLERO, false);
		expect(sesion).not.toBeNull();
		guardarSesion(sesion!);
		vi.spyOn(apiClient, "post").mockRejectedValue(rechazo(500, "falla del backend"));
		const clear = vi.spyOn(queryClient, "clear");

		await expect(cerrarSesion()).resolves.toBeUndefined();

		expect(obtenerSesion()).toBeNull();
		expect(clear).toHaveBeenCalledTimes(1);
	});

	it("cambiarPassword envía las tres contraseñas, limpia la sesión y vacía la caché al confirmar", async () => {
		const sesion = crearSesion(JWT_PLANILLERO, true);
		expect(sesion).not.toBeNull();
		guardarSesion(sesion!);
		const put = vi.spyOn(apiClient, "put").mockResolvedValue(respuesta(204, null));
		const clear = vi.spyOn(queryClient, "clear");
		const cambio: CredencialesCambio = {
			oldPassword: "temporal-1",
			newPassword: "nueva-secreta",
			newPassword2: "nueva-secreta",
		};

		await cambiarPassword(cambio);

		expect(put).toHaveBeenCalledWith("/usuarios/password", cambio);
		expect(obtenerSesion()).toBeNull();
		expect(clear).toHaveBeenCalledTimes(1);
	});
});
