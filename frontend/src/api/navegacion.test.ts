// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import "../router";
import { navegarACambioPassword, navegarALogin, navegarSegunSesion } from "./navegacion";
import { crearSesion, guardarSesion, limpiarSesion } from "./session";

function crearJwt(carga: Record<string, unknown>): string {
	const codificar = (valor: string) =>
		btoa(valor).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	return `${codificar(JSON.stringify({ alg: "HS256" }))}.${codificar(JSON.stringify(carga))}.firma`;
}

function sembrarSesion(rol: "ADMIN" | "PLANILLERO", debeCambiarPassword = false): void {
	const sesion = crearSesion(crearJwt({ sub: "1", rol, ver: 1 }), debeCambiarPassword);
	expect(sesion).not.toBeNull();
	guardarSesion(sesion!);
}

describe("navegación de sesión", () => {
	afterEach(() => {
		limpiarSesion();
	});

	it("sin sesión lleva al login", async () => {
		limpiarSesion();

		await navegarSegunSesion();

		expect(window.location.pathname).toBe("/login");
	});

	it("un admin cae en el dashboard admin", async () => {
		sembrarSesion("ADMIN");

		await navegarSegunSesion();

		expect(window.location.pathname).toBe("/admin");
	});

	it("un planillero cae en su panel", async () => {
		sembrarSesion("PLANILLERO");

		await navegarSegunSesion();

		expect(window.location.pathname).toBe("/planillero");
	});

	it("el cambio de contraseña pendiente tiene prioridad, también para admins", async () => {
		sembrarSesion("ADMIN", true);

		await navegarSegunSesion();

		expect(window.location.pathname).toBe("/change-password");
	});

	it("navegarALogin y navegarACambioPassword apuntan a sus rutas", async () => {
		await navegarALogin();
		expect(window.location.pathname).toBe("/login");

		// /change-password exige sesión: con una vigente llega a la pantalla.
		sembrarSesion("PLANILLERO");
		await navegarACambioPassword();
		expect(window.location.pathname).toBe("/change-password");
	});
});
