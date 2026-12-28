// Datos de prueba compartidos por las pantallas públicas: proyecciones
// equivalentes a las del backend (mismo vocabulario de estados, fechas ISO sin
// zona). Es material de prueba; las pantallas no lo importan.

import type { EquipoDTO, MiembroPlantelDTO } from "../../api/equipos";
import type { JugadorDTO } from "../../api/jugadores";
import type { PartidoDTO } from "../../api/partidos";
import type { PizarraEnVivoDTO } from "../../api/pizarra";

export const RIVER = "5f0c2b1a-1111-4a11-8111-000000000001";
export const BOCA = "5f0c2b1a-1111-4a11-8111-000000000002";
export const CIUDAD = "5f0c2b1a-1111-4a11-8111-000000000003";
export const UPCN = "5f0c2b1a-1111-4a11-8111-000000000004";
export const BOLIVAR = "5f0c2b1a-1111-4a11-8111-000000000005";
export const MONTEROS = "5f0c2b1a-1111-4a11-8111-000000000006";

export const LUCIA = "6a1c3d2b-2222-4a22-9222-000000000001";
export const MARTINA = "6a1c3d2b-2222-4a22-9222-000000000002";

export const equiposPrueba: EquipoDTO[] = [
  { id: RIVER, nombreClub: "River Plate", entrenador: "M. Méndez", activo: true },
  { id: BOCA, nombreClub: "Boca Juniors", entrenador: "D. Ríos", activo: true },
  { id: CIUDAD, nombreClub: "Ciudad Voley", entrenador: null, activo: true },
  { id: UPCN, nombreClub: "UPCN San Juan", entrenador: null, activo: true },
];

export const plantelRiver: MiembroPlantelDTO[] = [
  {
    id: LUCIA,
    nombre: "Lucía",
    apellido: "Álvarez",
    fechaNacimiento: "1999-04-12",
    posicion: "ARMADOR",
    dorsal: 7,
    activo: true,
  },
  {
    id: MARTINA,
    nombre: "Martina",
    apellido: "Fernández",
    fechaNacimiento: "2001-11-02",
    posicion: "PUNTA_RECEPTOR",
    dorsal: 10,
    activo: false,
  },
];

export const plantelBoca: MiembroPlantelDTO[] = [
  {
    id: MARTINA,
    nombre: "Martina",
    apellido: "Fernández",
    fechaNacimiento: "2001-11-02",
    posicion: "CENTRAL",
    dorsal: 3,
    activo: true,
  },
];

export const jugadoresPrueba: JugadorDTO[] = [
  { id: LUCIA, nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12", activo: true },
  { id: MARTINA, nombre: "Martina", apellido: "Fernández", fechaNacimiento: "2001-11-02", activo: true },
];

/** Fechas relativas a hoy para las ventanas de la lista de partidos. */
export function fechaRelativa(dias: number, hora: string): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  const [h, m] = hora.split(":");
  fecha.setHours(Number(h), Number(m ?? "0"), 0, 0);
  const acumular = (valor: number) => String(valor).padStart(2, "0");
  return `${fecha.getFullYear()}-${acumular(fecha.getMonth() + 1)}-${acumular(fecha.getDate())}T${hora}:00`;
}

export const partidoEnCurso: PartidoDTO = {
  id: "11111111-2222-4333-8444-000000000001",
  equipoLocalId: RIVER,
  equipoLocalNombre: "River Plate",
  equipoVisitanteId: BOCA,
  equipoVisitanteNombre: "Boca Juniors",
  fechaHora: fechaRelativa(0, "21:42"),
  estado: "EN_CURSO",
};

export const partidoProximoHoy: PartidoDTO = {
  id: "11111111-2222-4333-8444-000000000002",
  equipoLocalId: RIVER,
  equipoLocalNombre: "River Plate",
  equipoVisitanteId: CIUDAD,
  equipoVisitanteNombre: "Ciudad Voley",
  fechaHora: fechaRelativa(0, "20:00"),
  estado: "PROGRAMADO",
};

export const partidoProximoFuturo: PartidoDTO = {
  id: "11111111-2222-4333-8444-000000000003",
  equipoLocalId: UPCN,
  equipoLocalNombre: "UPCN San Juan",
  equipoVisitanteId: BOLIVAR,
  equipoVisitanteNombre: "Bolívar",
  fechaHora: fechaRelativa(4, "18:30"),
  estado: "PROGRAMADO",
};

export const partidoProximoFuturo2: PartidoDTO = {
  id: "11111111-2222-4333-8444-000000000004",
  equipoLocalId: BOCA,
  equipoLocalNombre: "Boca Juniors",
  equipoVisitanteId: MONTEROS,
  equipoVisitanteNombre: "Monteros",
  fechaHora: fechaRelativa(5, "21:00"),
  estado: "PROGRAMADO",
};

export const partidoFinalizado: PartidoDTO = {
  id: "11111111-2222-4333-8444-000000000005",
  equipoLocalId: RIVER,
  equipoLocalNombre: "River Plate",
  equipoVisitanteId: CIUDAD,
  equipoVisitanteNombre: "Ciudad Voley",
  fechaHora: fechaRelativa(-3, "19:00"),
  estado: "FINALIZADO",
};

export const partidosPrueba: PartidoDTO[] = [
  partidoFinalizado,
  partidoProximoHoy,
  partidoProximoFuturo2,
  partidoProximoFuturo,
  partidoEnCurso,
];

export function estadisticasDeEquipo(
  equipoId: string,
  nombre: string,
  jugadores: { jugadorId: string; nombre: string; apellido: string; puntos: number }[],
) {
  return {
    equipoId,
    nombre,
    totales: {
      ataques: 12,
      bloqueos: 4,
      saques: 6,
      errores: 3,
      puntosJugados: 39,
      recepciones: 21,
      erroresNoForzados: 5,
      erroresSaque: 2,
      puntos: 22,
      ataquePorcentaje: 47,
    },
    jugadores: jugadores.map((jugador) => ({
      jugadorId: jugador.jugadorId,
      nombre: jugador.nombre,
      apellido: jugador.apellido,
      valores: {
        ataques: 8,
        bloqueos: 3,
        saques: 4,
        errores: 1,
        puntosJugados: 20,
        recepciones: 10,
        erroresNoForzados: 2,
        erroresSaque: 1,
        puntos: jugador.puntos,
        ataquePorcentaje: 45,
      },
    })),
  };
}

/** La pizarra en curso: River 2 : 1 Boca, set 3 en 21-18, saca el local. */
export const pizarraEnCurso: PizarraEnVivoDTO = {
  equipoLocal: { id: RIVER, nombre: "River Plate" },
  equipoVisitante: { id: BOCA, nombre: "Boca Juniors" },
  setsLocal: 2,
  setsVisitante: 1,
  setActual: {
    numeroSet: 3,
    esTieBreak: false,
    limitePuntos: 25,
    puntosLocal: 21,
    puntosVisitante: 18,
  },
  equipoSaqueId: RIVER,
  estadoPartido: "EN_CURSO",
  estadoSet: "EN_JUEGO",
  ultimosEventos: [
    { jugadorId: LUCIA, jugadorNombre: "Lucía Álvarez", tipoFundamento: "ATAQUE" },
    { jugadorId: MARTINA, jugadorNombre: "Martina Fernández", tipoFundamento: "ERROR_SAQUE" },
  ],
  estadisticas: {
    partidoId: partidoEnCurso.id,
    equipoLocal: estadisticasDeEquipo(RIVER, "River Plate", [
      { jugadorId: LUCIA, nombre: "Lucía", apellido: "Álvarez", puntos: 12 },
    ]),
    equipoVisitante: estadisticasDeEquipo(BOCA, "Boca Juniors", [
      { jugadorId: MARTINA, nombre: "Martina", apellido: "Fernández", puntos: 9 },
    ]),
    sets: [],
  },
};

/** La pizarra del partido finalizado: River 3 : 1 Ciudad. */
export const pizarraFinalizado: PizarraEnVivoDTO = {
  ...pizarraEnCurso,
  setsLocal: 3,
  setsVisitante: 1,
  setActual: null,
  equipoSaqueId: null,
  estadoPartido: "FINALIZADO",
  estadoSet: null,
  estadisticas: null,
};
