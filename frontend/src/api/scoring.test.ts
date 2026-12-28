import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import {
  crearSet,
  clavesScoring,
  confirmarInicioPartido,
  confirmarPunto,
  cargarOpcionesPunto,
  esFundamentoValido,
  etiquetaFundamento,
  etiquetaPosicionCancha,
  FUNDAMENTOS,
  guardarAlineacion,
  POSICIONES_CANCHA,
  registrarSustitucion,
  seleccionarSaqueInicial,
  type OpcionesPuntoDTO,
  type SustitucionRegistradaDTO,
} from "./scoring";

beforeEach(() => {
  apiClient.get.mockReset();
  apiClient.post.mockReset();
  apiClient.put.mockReset();
  apiClient.delete.mockReset();
});

describe("scoring", () => {
  it("carga las opciones de punto de un set y equipo", async () => {
    const opciones: OpcionesPuntoDTO = {
      equipoId: "e1",
      equipoNombre: "Rosario Central Vóley",
      jugadores: [{ id: "j1", nombre: "Camila", apellido: "Sosa", dorsal: 4, enCancha: true }],
      Fundamentos: [...FUNDAMENTOS],
    };
    apiClient.get.mockResolvedValue({ data: opciones });

    await expect(cargarOpcionesPunto("s1", "e1")).resolves.toEqual(opciones);
    expect(apiClient.get).toHaveBeenCalledWith("/sets/s1/equipos/e1/opciones-punto");
  });

  it("crea un set y devuelve su inicio con límite y tie break", async () => {
    apiClient.post.mockResolvedValue({
      data: { setId: "s1", numeroSet: 5, esTieBreak: true, limitePuntos: 15 },
    });

    await expect(crearSet("p1")).resolves.toEqual({
      setId: "s1",
      numeroSet: 5,
      esTieBreak: true,
      limitePuntos: 15,
    });
    expect(apiClient.post).toHaveBeenCalledWith("/partidos/p1/sets");
  });

  it("guarda la alineación con el equipo en la consulta y los titulares en el cuerpo", async () => {
    const titulares = [
      { jugadorId: "j1", posicionEnCancha: 4 },
      { jugadorId: "j2", posicionEnCancha: 3 },
    ];
    apiClient.put.mockResolvedValue({
      data: { equipoId: "e1", equipoNombre: "Local", jugadores: [] },
    });

    await expect(guardarAlineacion("p1", "s1", "e1", titulares)).resolves.toMatchObject({
      equipoId: "e1",
    });
    expect(apiClient.put).toHaveBeenCalledWith(
      "/partidos/p1/sets/s1/alineacion",
      titulares,
      { params: { equipoId: "e1" } },
    );
  });

  it("selecciona el saque inicial con el cuerpo { equipoId } y espera 204 sin datos", async () => {
    apiClient.post.mockResolvedValue({ data: undefined, status: 204 });

    await expect(seleccionarSaqueInicial("p1", "s1", "e2")).resolves.toBeUndefined();
    expect(apiClient.post).toHaveBeenCalledWith("/partidos/p1/sets/s1/saque-inicial", {
      equipoId: "e2",
    });
  });

  it("confirma el inicio del partido con el cuerpo { setId }", async () => {
    apiClient.post.mockResolvedValue({ data: { mensaje: "Partido iniciado correctamente" } });

    await expect(confirmarInicioPartido("p1", "s1")).resolves.toEqual({
      mensaje: "Partido iniciado correctamente",
    });
    expect(apiClient.post).toHaveBeenCalledWith("/partidos/p1/inicio", { setId: "s1" });
  });

  it("confirma un punto con equipo, jugador y fundamento del dominio", async () => {
    apiClient.post.mockResolvedValue({ data: { mensaje: "Punto registrado" } });

    await expect(
      confirmarPunto("p1", { equipoId: "e1", jugadorId: "j3", fundamento: "ATAQUE" }),
    ).resolves.toEqual({ mensaje: "Punto registrado" });
    expect(apiClient.post).toHaveBeenCalledWith("/partidos/p1/confirmar-punto", {
      equipoId: "e1",
      jugadorId: "j3",
      fundamento: "ATAQUE",
    });
  });

  it("registra una sustitución y devuelve el tipo y los cambios restantes", async () => {
    const registrada: SustitucionRegistradaDTO = {
      id: "su1",
      equipoId: "e1",
      jugadorSaleId: "j1",
      jugadorEntraId: "j7",
      tipo: "REGULAR",
      cambiosRestantes: 4,
    };
    apiClient.post.mockResolvedValue({ data: registrada });

    await expect(
      registrarSustitucion("p1", "s1", { equipoId: "e1", jugadorSaleId: "j1", jugadorEntraId: "j7" }),
    ).resolves.toEqual(registrada);
    expect(apiClient.post).toHaveBeenCalledWith("/partidos/p1/sets/s1/sustituciones", {
      equipoId: "e1",
      jugadorSaleId: "j1",
      jugadorEntraId: "j7",
    });
  });

  it("propaga los errores del backend con su mensaje de negocio", async () => {
    const error = {
      response: { status: 409, data: { status: 409, error: "Regla de negocio", mensaje: "El equipo no pertenece a este set" } },
    };
    apiClient.post.mockRejectedValue(error);

    await expect(
      registrarSustitucion("p1", "s1", { equipoId: "e9", jugadorSaleId: "j1", jugadorEntraId: "j2" }),
    ).rejects.toBe(error);
  });

  it("expone los siete fundamentos del dominio con su etiqueta del diseño", () => {
    expect(FUNDAMENTOS).toEqual([
      "SAQUE",
      "ATAQUE",
      "BLOQUEO",
      "DEFENSA",
      "RECEPCION",
      "ERROR_NO_FORZADO",
      "ERROR_SAQUE",
    ]);

    expect(etiquetaFundamento("SAQUE")).toBe("Saque");
    expect(etiquetaFundamento("ATAQUE")).toBe("Ataque");
    expect(etiquetaFundamento("BLOQUEO")).toBe("Bloqueo");
    expect(etiquetaFundamento("DEFENSA")).toBe("Defensa");
    expect(etiquetaFundamento("RECEPCION")).toBe("Recepción");
    expect(etiquetaFundamento("ERROR_NO_FORZADO")).toBe("Error no forzado");
    expect(etiquetaFundamento("ERROR_SAQUE")).toBe("Error de saque");
    // Un nombre desconocido no se inventa: vuelve tal cual.
    expect(etiquetaFundamento("OTRO")).toBe("OTRO");

    expect(esFundamentoValido("BLOQUEO")).toBe(true);
    expect(esFundamentoValido("otro")).toBe(false);
  });

  it("expone las seis posiciones de cancha en el orden de rotación del diseño", () => {
    expect(POSICIONES_CANCHA.map((posicion) => posicion.value)).toEqual([4, 3, 2, 5, 6, 1]);
    expect(etiquetaPosicionCancha(1)).toBe("Posición 1");
    expect(etiquetaPosicionCancha(6)).toBe("Posición 6");
  });

  it("usa claves de consulta estables por set y equipo", () => {
    expect(clavesScoring.opciones("s1", "e1")).toEqual(["scoring", "opciones", "s1", "e1"]);
    expect(clavesScoring.opciones("s2", "e1")).not.toEqual(clavesScoring.opciones("s1", "e1"));
  });
});
