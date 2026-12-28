// Módulo de sesión: única excepción de la frontera autorizada a tocar
// sessionStorage (token JWT en memoria de pestaña, se limpia en logout/401).
// El rol viaja en el claim `rol` del JWT; el navegador no verifica la firma,
// el backend es quien autoriza.

export type RolSesion = "ADMIN" | "PLANILLERO";

export type Sesion = {
  token: string;
  rol: RolSesion;
  debeCambiarPassword: boolean;
};

const CLAVE_SESION = "voleytrack.sesion";

export function guardarSesion(sesion: Sesion): void {
  if (!sesionDisponible()) return;
  try {
    window.sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    // Si el navegador bloquea la escritura, la sesión simplemente no persiste.
  }
}

export function obtenerSesion(): Sesion | null {
  if (!sesionDisponible()) return null;
  let cruda: string | null = null;
  try {
    cruda = window.sessionStorage.getItem(CLAVE_SESION);
  } catch {
    return null;
  }
  if (!cruda) return null;
  try {
    const sesion = interpretarSesion(JSON.parse(cruda));
    if (!sesion || estaExpirado(sesion.token)) {
      limpiarSesion();
      return null;
    }
    return sesion;
  } catch {
    limpiarSesion();
    return null;
  }
}

export function obtenerToken(): string | null {
  return obtenerSesion()?.token ?? null;
}

// El backend responde 403 "Debe cambiar la contraseña" en las mutaciones
// bloqueadas por el cambio obligatorio; la sesión guardada se actualiza para
// que las guardas de ruta mantengan al usuario en el cambio hasta resolverlo.
export function marcarCambioObligatorio(): void {
  const sesion = obtenerSesion();
  if (!sesion || sesion.debeCambiarPassword) return;
  guardarSesion({ ...sesion, debeCambiarPassword: true });
}

export function limpiarSesion(): void {
  if (!sesionDisponible()) return;
  try {
    window.sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    // Sin acceso de escritura no hay nada que borrar.
  }
}

// Arma la sesión a partir del JWT devuelto por el login, decodificando el rol
// del payload (base64url, sin verificación criptográfica en el cliente).
export function crearSesion(token: string, debeCambiarPassword: boolean): Sesion | null {
  const rol = decodificarRol(token);
  if (!rol || estaExpirado(token)) return null;
  return { token, rol, debeCambiarPassword };
}

export function decodificarRol(token: string): RolSesion | null {
  const carga = decodificarCarga(token);
  return carga?.rol === "ADMIN" || carga?.rol === "PLANILLERO" ? carga.rol : null;
}

function estaExpirado(token: string): boolean {
  const carga = decodificarCarga(token);
  return typeof carga?.exp === "number" && carga.exp * 1000 <= Date.now();
}

function decodificarCarga(token: string): { rol?: unknown; exp?: unknown } | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  try {
    const carga = JSON.parse(decodificarBase64Url(partes[1])) as unknown;
    return typeof carga === "object" && carga !== null
      ? (carga as { rol?: unknown; exp?: unknown })
      : null;
  } catch {
    return null;
  }
}

function interpretarSesion(valor: unknown): Sesion | null {
  if (typeof valor !== "object" || valor === null) return null;
  const candidata = valor as Partial<Sesion>;
  if (typeof candidata.token !== "string" || candidata.token === "") return null;
  if (candidata.rol !== "ADMIN" && candidata.rol !== "PLANILLERO") return null;
  if (typeof candidata.debeCambiarPassword !== "boolean") return null;
  return {
    token: candidata.token,
    rol: candidata.rol,
    debeCambiarPassword: candidata.debeCambiarPassword,
  };
}

function sesionDisponible(): boolean {
  try {
    return typeof window !== "undefined" && Boolean(window.sessionStorage);
  } catch {
    // Navegadores con bloqueo estricto lanzan al tocar sessionStorage.
    return false;
  }
}

function decodificarBase64Url(valor: string): string {
  const base64 = valor.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = "=".repeat((4 - (base64.length % 4)) % 4);
  const binaria = atob(base64 + relleno);
  const bytes = Uint8Array.from(binaria, (caracter) => caracter.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
