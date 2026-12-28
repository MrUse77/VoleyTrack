// Puente de navegación para los flujos de sesión: destino tras el login,
// logout, 401 global y 403 de cambio obligatorio. El router registra su
// callback al inicializarse para evitar el ciclo estático/dinámico entre
// src/api/navegacion.ts y src/router.tsx.

import { obtenerSesion } from "./session";

export type DestinoSesion = "/login" | "/change-password" | "/admin" | "/planillero";
type NavegadorSesion = (destino: DestinoSesion) => Promise<void>;

let navegador: NavegadorSesion | null = null;

export function registrarNavegador(fn: NavegadorSesion): void {
  navegador = fn;
}

async function irA(destino: DestinoSesion): Promise<void> {
  if (!navegador) {
    throw new Error("El navegador de sesión no está registrado");
  }
  await navegador(destino);
}

export function navegarALogin(): Promise<void> {
  return irA("/login");
}

export function navegarACambioPassword(): Promise<void> {
  return irA("/change-password");
}

// Tras un login exitoso la sesión ya está guardada: el cambio de contraseña
// pendiente tiene prioridad (también para admins) y sin él cada rol cae en su
// pantalla de inicio.
export function navegarSegunSesion(): Promise<void> {
  const sesion = obtenerSesion();
  if (!sesion) return navegarALogin();
  if (sesion.debeCambiarPassword) return navegarACambioPassword();
  return irA(sesion.rol === "ADMIN" ? "/admin" : "/planillero");
}
