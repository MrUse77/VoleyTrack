// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PizarraEnVivoDTO } from "./pizarra";

// El transporte de la pizarra se stubbea: la sesión se prueba contra un
// doble que permite disparar apertura, cuadros y cierre a mano.
class DobleEnlace {
  static instancias: DobleEnlace[] = [];

  url: string;
  abierto = false;
  cerrado = false;
  onopen: (() => void) | null = null;
  onmessage: ((evento: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    DobleEnlace.instancias.push(this);
  }

  abrir() {
    this.abierto = true;
    this.onopen?.();
  }

  recibir(datos: unknown) {
    this.onmessage?.({ data: datos });
  }

  cerrarEnlace() {
    this.onclose?.();
  }

  close() {
    this.cerrado = true;
  }
}

const obtenerPizarra = vi.hoisted(() => vi.fn());

vi.mock("./partidos", () => ({ obtenerPizarra }));

const { SesionPizarra, urlPizarra } = await import("./pizarra");

const pizarra: PizarraEnVivoDTO = {
  equipoLocal: { id: "e1", nombre: "River Plate" },
  equipoVisitante: { id: "e2", nombre: "Boca Juniors" },
  setsLocal: 2,
  setsVisitante: 1,
  setActual: { numeroSet: 3, esTieBreak: false, limitePuntos: 25, puntosLocal: 21, puntosVisitante: 18 },
  equipoSaqueId: "e1",
  estadoPartido: "EN_CURSO",
  estadoSet: "EN_JUEGO",
  ultimosEventos: [],
  estadisticas: null,
};

type Senales = {
  pizarras: PizarraEnVivoDTO[];
  eventos: unknown[];
  estados: string[];
};

function crearSenales(): Senales {
  const senales = { pizarras: [], eventos: [], estados: [] };
  return senales;
}

function crearSesion(partidoId = "p1", senales = crearSenales()) {
  const sesion = new SesionPizarra(partidoId, {
    alPizarra: (p) => senales.pizarras.push(p),
    alEvento: (e) => senales.eventos.push(e),
    alEstado: (e) => senales.estados.push(e),
  });
  return { sesion, senales };
}

beforeEach(() => {
  DobleEnlace.instancias = [];
  vi.stubGlobal("WebSocket", DobleEnlace as unknown as typeof WebSocket);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("urlPizarra", () => {
  it("deriva la base de la ubicación del navegador por omisión", () => {
    expect(urlPizarra("p1")).toBe("ws://localhost:3000/ws/partidos/p1");
  });

  it("honra una base absoluta configurada", () => {
    vi.stubEnv("VITE_WS_URL", "wss://tablero.example.com/ws");
    expect(urlPizarra("p1")).toBe("wss://tablero.example.com/ws/partidos/p1");
  });

  it("honra una base relativa configurada sobre la ubicación", () => {
    vi.stubEnv("VITE_WS_URL", "/pizarra");
    expect(urlPizarra("p1")).toBe("ws://localhost:3000/pizarra/partidos/p1");
  });
});

describe("SesionPizarra", () => {
  it("abre el enlace del partido y marca en_vivo al conectar", () => {
    const { sesion, senales } = crearSesion();
    sesion.conectar();

    expect(DobleEnlace.instancias).toHaveLength(1);
    expect(DobleEnlace.instancias[0].url).toBe(urlPizarra("p1"));
    expect(senales.estados).toEqual(["conectando"]);

    DobleEnlace.instancias[0].abrir();
    expect(senales.estados).toEqual(["conectando", "en_vivo"]);
  });

  it("aplica el estado inicial y los cuadros de punto registrado", () => {
    const { sesion, senales } = crearSesion();
    sesion.conectar();
    const enlace = DobleEnlace.instancias[0];
    enlace.abrir();

    enlace.recibir(JSON.stringify({ tipo: "ESTADO_INICIAL", evento: null, pizarra }));
    enlace.recibir(
      JSON.stringify({
        tipo: "PUNTO_REGISTRADO",
        evento: { equipoId: "e1", jugadorId: "j1", jugadorNombre: "Lucía", jugadorApellido: "Álvarez", fundamento: "ATAQUE", numeroSet: 3 },
        pizarra: { ...pizarra, setsLocal: 3 },
      }),
    );

    expect(senales.pizarras).toHaveLength(2);
    expect(senales.pizarras[1]).toMatchObject({ setsLocal: 3 });
    expect(senales.eventos).toHaveLength(1);
    expect(senales.eventos[0]).toMatchObject({ fundamento: "ATAQUE" });
  });

  it("ignora cuadros que no se pueden interpretar", () => {
    const { sesion, senales } = crearSesion();
    sesion.conectar();
    const enlace = DobleEnlace.instancias[0];
    enlace.abrir();

    enlace.recibir("no es json");
    enlace.recibir(JSON.stringify({ tipo: "PUNTO_REGISTRADO" }));

    expect(senales.pizarras).toHaveLength(0);
    expect(senales.eventos).toHaveLength(0);
  });

  it("reconecta con espera creciente y sondea el respaldo mientras no hay enlace", async () => {
    obtenerPizarra.mockResolvedValue({ ...pizarra, setsLocal: 3 });
    const { sesion, senales } = crearSesion();
    sesion.conectar();
    const enlace = DobleEnlace.instancias[0];
    enlace.abrir();
    enlace.cerrarEnlace();

    // Respaldo inmediato + reconexión a 1s.
    await vi.advanceTimersByTimeAsync(0);
    expect(senales.estados).toEqual(["conectando", "en_vivo", "reconectando"]);
    expect(senales.pizarras).toHaveLength(1);
    expect(obtenerPizarra).toHaveBeenCalledWith("p1");

    await vi.advanceTimersByTimeAsync(1000);
    expect(DobleEnlace.instancias).toHaveLength(2);

    // La segunda caída sin abrir el nuevo enlace espera 2s.
    DobleEnlace.instancias[1].cerrarEnlace();
    await vi.advanceTimersByTimeAsync(1000);
    expect(DobleEnlace.instancias).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(DobleEnlace.instancias).toHaveLength(3);

    // El sondeo del respaldo sigue corriendo cada 5s mientras reconecta.
    const llamadasAlCorte = obtenerPizarra.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(obtenerPizarra.mock.calls.length).toBeGreaterThan(llamadasAlCorte);
  });

  it("reinicia la espera tras un enlace establecido", async () => {
    const { sesion } = crearSesion();
    sesion.conectar();
    DobleEnlace.instancias[0].abrir();
    DobleEnlace.instancias[0].cerrarEnlace();
    await vi.advanceTimersByTimeAsync(1000);
    expect(DobleEnlace.instancias).toHaveLength(2);

    // Abrir el nuevo enlace repone la espera base: la próxima caída
    // reconecta a 1s otra vez.
    DobleEnlace.instancias[1].abrir();
    DobleEnlace.instancias[1].cerrarEnlace();
    await vi.advanceTimersByTimeAsync(999);
    expect(DobleEnlace.instancias).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(DobleEnlace.instancias).toHaveLength(3);
  });

  it("acota la espera creciente al máximo con caídas consecutivas", async () => {
    const { sesion } = crearSesion();
    sesion.conectar();
    DobleEnlace.instancias[0].cerrarEnlace();

    // Caídas consecutivas sin abrir: 1s, 2s, 4s, 8s y tope 10s.
    const esperas = [1000, 2000, 4000, 8000];
    for (const espera of esperas) {
      await vi.advanceTimersByTimeAsync(espera - 1);
      const antes = DobleEnlace.instancias.length;
      await vi.advanceTimersByTimeAsync(1);
      expect(DobleEnlace.instancias.length).toBe(antes + 1);
      DobleEnlace.instancias.at(-1)!.cerrarEnlace();
    }

    // La quinta espera ya supera el tope: sigue a 10s.
    await vi.advanceTimersByTimeAsync(9999);
    const antes = DobleEnlace.instancias.length;
    await vi.advanceTimersByTimeAsync(1);
    expect(DobleEnlace.instancias.length).toBe(antes + 1);
  });

  it("al cerrar no deja temporizadores ni reintentos (sin filtraciones)", async () => {
    obtenerPizarra.mockResolvedValue(pizarra);
    const { sesion, senales } = crearSesion();
    sesion.conectar();
    const enlace = DobleEnlace.instancias[0];
    enlace.cerrarEnlace();
    await vi.advanceTimersByTimeAsync(0);

    sesion.cerrar();
    const pizarras = senales.pizarras.length;
    const enlaces = DobleEnlace.instancias.length;

    await vi.advanceTimersByTimeAsync(60000);
    expect(DobleEnlace.instancias).toHaveLength(enlaces);
    expect(senales.pizarras).toHaveLength(pizarras);
    expect(enlace.cerrado).toBe(true);
    // El socket del doble recibe close una sola vez, desde el cierre propio.
    expect(senales.estados.at(-1)).toBe("reconectando");
  });

  it("aplica el snapshot de respaldo cuando el enlace no vuelve", async () => {
    obtenerPizarra.mockResolvedValue({ ...pizarra, setsVisitante: 2 });
    const { sesion, senales } = crearSesion();
    sesion.conectar();
    DobleEnlace.instancias[0].cerrarEnlace();

    await vi.advanceTimersByTimeAsync(5000);
    const respaldos = senales.pizarras.filter((item) => item.setsVisitante === 2);
    expect(respaldos).toHaveLength(2); // inmediato + primer intervalo
  });

  it("cierra el enlace en curso al desmontar", () => {
    const { sesion } = crearSesion();
    sesion.conectar();
    const enlace = DobleEnlace.instancias[0];
    enlace.abrir();

    sesion.cerrar();
    expect(enlace.cerrado).toBe(true);
    expect(enlace.onopen).toBeNull();
    expect(enlace.onclose).toBeNull();
  });
});
