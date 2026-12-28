// Pizarra en vivo: tipos de la proyección del backend y la sesión de
// actualización en vivo sobre /ws/partidos/{partidoId}. El servidor envía
// cuadros JSON CambioPizarraDTO { tipo, evento, pizarra }; el cliente nunca
// envía mensajes. Si el enlace cae, la sesión reconecta con espera
// exponencial (1s → 2s → 4s … tope 10s) y, mientras no hay enlace, consulta el
// snapshot REST GET /api/partidos/{id}/pizarra en forma periódica.

import { useEffect, useState } from "react";
import { obtenerPizarra } from "./partidos";

export type EquipoPizarraDTO = {
  id: string;
  nombre: string;
};

export type SetActualDTO = {
  numeroSet: number;
  esTieBreak: boolean;
  limitePuntos: number;
  puntosLocal: number;
  puntosVisitante: number;
  setId?: string;
};

export type EventoPizarraDTO = {
  jugadorId: string;
  jugadorNombre: string;
  tipoFundamento: string;
};

export type PuntoRegistradoDTO = {
  equipoId: string;
  jugadorId: string;
  jugadorNombre: string;
  jugadorApellido: string;
  fundamento: string;
  numeroSet: number;
};

export type PizarraEnVivoDTO = {
  equipoLocal: EquipoPizarraDTO;
  equipoVisitante: EquipoPizarraDTO;
  setsLocal: number;
  setsVisitante: number;
  setActual: SetActualDTO | null;
  equipoSaqueId: string | null;
  estadoPartido: string;
  estadoSet: string | null;
  ultimosEventos: EventoPizarraDTO[];
  estadisticas: EstadisticasPartidoDTO | null;
};

export type CambioPizarraDTO = {
  tipo: "ESTADO_INICIAL" | "PUNTO_REGISTRADO";
  evento: PuntoRegistradoDTO | null;
  pizarra: PizarraEnVivoDTO;
};

export type EstadisticasPartidoDTO = {
  partidoId: string;
  equipoLocal: EstadisticaEquipoDTO;
  equipoVisitante: EstadisticaEquipoDTO;
  sets: EstadisticaSetDTO[];
};

export type EstadisticaEquipoDTO = {
  equipoId: string;
  nombre: string;
  totales: EstadisticaValoresDTO;
  jugadores: EstadisticaJugadorDTO[];
};

export type EstadisticaJugadorDTO = {
  jugadorId: string;
  nombre: string;
  apellido: string;
  valores: EstadisticaValoresDTO;
};

export type EstadisticaValoresDTO = {
  ataques: number;
  bloqueos: number;
  saques: number;
  errores: number;
  puntosJugados: number;
  recepciones: number;
  erroresNoForzados: number;
  erroresSaque: number;
  puntos: number;
  ataquePorcentaje: number;
};

export type EstadisticaSetDTO = {
  numeroSet: number;
  esTieBreak: boolean;
  estado: string;
  equipoLocal: EstadisticaEquipoDTO;
  equipoVisitante: EstadisticaEquipoDTO;
};

export type EstadoConexionPizarra =
  | "conectando"
  | "en_vivo"
  | "reconectando"
  | "sin_conexion";

// Espera entre reintentos: 1s → 2s → 4s → 8s → tope 10s; se reinicia con cada
// enlace establecido.
const RETRASO_BASE_MS = 1000;
const RETRASO_MAXIMO_MS = 10000;
// Mientras la sesión no tiene enlace, snapshot REST de respaldo cada 5s.
const SONDEO_RESPALDO_MS = 5000;

export function urlPizarra(partidoId: string): string {
  const base = baseDelEnlace().replace(/\/+$/, "");
  return `${base}/partidos/${partidoId}`;
}

// VITE_WS_URL admite una base absoluta (ws://host/ws) o una ruta relativa
// ("/ws", combinada con la ubicación del navegador); sin configuración se
// deriva de la ubicación.
function baseDelEnlace(): string {
  const esquema = window.location.protocol === "https:" ? "wss:" : "ws:";
  const configurada = import.meta.env.VITE_WS_URL;
  if (typeof configurada === "string" && configurada !== "") {
    if (/^wss?:/i.test(configurada)) return configurada;
    return `${esquema}//${window.location.host}${configurada}`;
  }
  return `${esquema}//${window.location.host}/ws`;
}

export type SenalesPizarra = {
  alPizarra: (pizarra: PizarraEnVivoDTO) => void;
  alEvento: (evento: PuntoRegistradoDTO) => void;
  alEstado: (estado: EstadoConexionPizarra) => void;
};

/** Sesión de una pizarra: abre el enlace, interpreta cuadros, reconecta y
 * sondea el snapshot de respaldo mientras no hay enlace. Un objeto por
 * partido; `cerrar` la desmonta sin dejar temporizadores ni reintentos. */
export class SesionPizarra {
  private readonly partidoId: string;
  private readonly senales: SenalesPizarra;
  private enlace: WebSocket | null = null;
  private reintentos = 0;
  private temporizadores = new Set<ReturnType<typeof setTimeout>>();
  private sondeo: ReturnType<typeof setInterval> | null = null;
  private cerrada = false;

  constructor(partidoId: string, senales: SenalesPizarra) {
    this.partidoId = partidoId;
    this.senales = senales;
  }

  conectar(): void {
    this.abrirEnlace();
  }

  cerrar(): void {
    this.cerrada = true;
    this.detenerSondeo();
    for (const temporizador of this.temporizadores) clearTimeout(temporizador);
    this.temporizadores.clear();
    const enlace = this.enlace;
    if (enlace) {
      enlace.onopen = null;
      enlace.onmessage = null;
      enlace.onerror = null;
      enlace.onclose = null;
      enlace.close();
      this.enlace = null;
    }
  }

  private abrirEnlace(): void {
    if (this.cerrada) return;
    this.senales.alEstado("conectando");
    const enlace = new WebSocket(urlPizarra(this.partidoId));
    this.enlace = enlace;

    enlace.onopen = () => {
      if (this.cerrada) return;
      this.reintentos = 0;
      this.detenerSondeo();
      this.senales.alEstado("en_vivo");
    };

    enlace.onmessage = (evento) => {
      if (this.cerrada) return;
      this.interpretar(evento.data);
    };

    // El cierre sigue siempre al error de transporte: la reconexión se
    // programa desde onclose.
    enlace.onerror = () => {};
    enlace.onclose = () => {
      if (this.cerrada) return;
      this.programarReconexion();
    };
  }

  private interpretar(datos: unknown): void {
    let cuadro: CambioPizarraDTO;
    try {
      cuadro = JSON.parse(String(datos)) as CambioPizarraDTO;
    } catch {
      return;
    }
    if (!cuadro || typeof cuadro !== "object" || !cuadro.pizarra) return;
    this.senales.alPizarra(cuadro.pizarra);
    if (cuadro.evento) this.senales.alEvento(cuadro.evento);
  }

  private programarReconexion(): void {
    this.senales.alEstado("reconectando");
    this.iniciarSondeo();
    const retraso = Math.min(RETRASO_BASE_MS * 2 ** this.reintentos, RETRASO_MAXIMO_MS);
    this.reintentos += 1;
    const temporizador = setTimeout(() => {
      this.temporizadores.delete(temporizador);
      this.abrirEnlace();
    }, retraso);
    this.temporizadores.add(temporizador);
  }

  private iniciarSondeo(): void {
    if (this.sondeo) return;
    void this.consultarRespaldo();
    this.sondeo = setInterval(() => void this.consultarRespaldo(), SONDEO_RESPALDO_MS);
  }

  private detenerSondeo(): void {
    if (this.sondeo) {
      clearInterval(this.sondeo);
      this.sondeo = null;
    }
  }

  private async consultarRespaldo(): Promise<void> {
    try {
      const pizarra = await obtenerPizarra(this.partidoId);
      if (!this.cerrada) this.senales.alPizarra(pizarra);
    } catch {
      // Sin snapshot disponible: la pizarra visible se mantiene.
    }
  }
}

export type PizarraViva = {
  pizarra: PizarraEnVivoDTO | null;
  estadoConexion: EstadoConexionPizarra;
  ultimoEvento: PuntoRegistradoDTO | null;
};

type EstadoVivo = PizarraViva & { partidoId?: string };

const SIN_DATOS: EstadoVivo = { pizarra: null, estadoConexion: "conectando", ultimoEvento: null };

/** Actualización en vivo de una pizarra: cuadros del enlace de pizarra con
 * reconexión y respaldo; estados de conexión para la interfaz. El estado
 * queda etiquetado con el partido al que pertenece: al cambiar de partido la
 * vista vuelve al estado inicial sin setState dentro del efecto. */
export function usePizarraEnVivo(partidoId: string | undefined): PizarraViva {
  const [estado, setEstado] = useState<EstadoVivo>(SIN_DATOS);

  useEffect(() => {
    if (!partidoId) return;

    const sesion = new SesionPizarra(partidoId, {
      alPizarra: (pizarra) =>
        setEstado((prev) =>
          prev.partidoId === partidoId
            ? { ...prev, pizarra }
            : { partidoId, pizarra, estadoConexion: "en_vivo", ultimoEvento: null },
        ),
      alEvento: (evento) =>
        setEstado((prev) => (prev.partidoId === partidoId ? { ...prev, ultimoEvento: evento } : prev)),
      alEstado: (estadoConexion) =>
        setEstado((prev) =>
          prev.partidoId === partidoId
            ? { ...prev, estadoConexion }
            : { partidoId, pizarra: null, estadoConexion, ultimoEvento: null },
        ),
    });
    sesion.conectar();
    return () => sesion.cerrar();
  }, [partidoId]);

  return estado.partidoId === partidoId ? estado : SIN_DATOS;
}
