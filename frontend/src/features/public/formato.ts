// Etiquetas de fecha y hora para las vistas públicas: la proyección del
// backend entrega fechas ISO sin zona ("2026-03-15T20:30:00") y las pantallas
// del diseño muestran "15/03 · 20:30".

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, "0");
}

/** "15/03 · 20:30" — la etiqueta de fecha y hora de las cards y filas. */
export function fechaHoraEtiqueta(fechaHora: string): string {
  const fecha = new Date(fechaHora);
  if (Number.isNaN(fecha.getTime())) return "—";
  return `${dosDigitos(fecha.getDate())}/${dosDigitos(fecha.getMonth() + 1)} · ${dosDigitos(
    fecha.getHours(),
  )}:${dosDigitos(fecha.getMinutes())}`;
}

/** "20:30" — la hora sola, para el reloj del destacado. */
export function horaEtiqueta(fechaHora: string): string {
  const fecha = new Date(fechaHora);
  if (Number.isNaN(fecha.getTime())) return "—";
  return `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
}

/** ¿La fecha cae en el día de hoy (calendario local)? Para la pestaña "Hoy". */
export function esHoy(fechaHora: string): boolean {
  const fecha = new Date(fechaHora);
  if (Number.isNaN(fecha.getTime())) return false;
  const hoy = new Date();
  return (
    fecha.getFullYear() === hoy.getFullYear() &&
    fecha.getMonth() === hoy.getMonth() &&
    fecha.getDate() === hoy.getDate()
  );
}

/** ¿La fecha es posterior a hoy? Para la pestaña "Próximos". */
export function esFuturo(fechaHora: string): boolean {
  const fecha = new Date(fechaHora);
  if (Number.isNaN(fecha.getTime())) return false;
  const finDeHoy = new Date();
  finDeHoy.setHours(23, 59, 59, 999);
  return fecha.getTime() > finDeHoy.getTime();
}
