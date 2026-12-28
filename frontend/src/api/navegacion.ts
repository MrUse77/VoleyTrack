// Puente de navegación para los flujos de sesión: destino tras el login,
// logout, 401 global y 403 de cambio obligatorio. La importación del router es
// dinámica a propósito: el módulo del router importa las pantallas de auth, y
// una importación estática cerraría el ciclo evaluando la pantalla antes de
// que esté inicializada.

import { obtenerSesion } from "./session";

type DestinoSesion = "/login" | "/change-password" | "/admin" | "/planillero";

async function irA(destino: DestinoSesion): Promise<void> {
  const { router } = await import("../router");
  await router.navigate({ to: destino });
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
