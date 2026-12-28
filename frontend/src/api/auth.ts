// Servicio de autenticación contra el backend (RF-15/17/18): login, logout y
// cambio de contraseña. La sesión persiste solo a través de los helpers de
// session.ts; los errores se propagan tal como los devuelve el backend para
// que la UI los muestre con extraerMensaje.

import { apiClient } from "./http";
import { queryClient } from "./queryClient";
import { crearSesion, guardarSesion, limpiarSesion, type Sesion } from "./session";

export type Credenciales = {
  email: string;
  password: string;
};

export type CredencialesCambio = {
  oldPassword: string;
  newPassword: string;
  newPassword2: string;
};

type SesionIniciadaDTO = {
  jwt: string;
  debeCambiarPassword: boolean;
};

export async function iniciarSesion(credenciales: Credenciales): Promise<Sesion> {
  const { data } = await apiClient.post<SesionIniciadaDTO>("/usuarios/login", {
    email: credenciales.email,
    password: credenciales.password,
  });
  const sesion = crearSesion(data.jwt, data.debeCambiarPassword);
  if (!sesion) throw new Error("No se pudo interpretar la sesión devuelta.");
  guardarSesion(sesion);
  return sesion;
}

// Best-effort: el cierre local se aplica siempre, aunque el pedido falle (por
// ejemplo con la sesión ya expirada), para no dejar al usuario encerrado en la
// app con una sesión que el backend ya invalidó.
export async function cerrarSesion(): Promise<void> {
  try {
    await apiClient.post("/usuarios/logout");
  } catch {
    // El cierre local de sesión no depende de la respuesta del backend.
  } finally {
    limpiarSesion();
    queryClient.clear();
  }
}

// 204 al confirmar: el backend invalida el token actual (nueva versión), así
// que la sesión local se limpia y el usuario vuelve a autenticarse.
export async function cambiarPassword(credenciales: CredencialesCambio): Promise<void> {
  await apiClient.put("/usuarios/password", {
    oldPassword: credenciales.oldPassword,
    newPassword: credenciales.newPassword,
    newPassword2: credenciales.newPassword2,
  });
  limpiarSesion();
  queryClient.clear();
}
