import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MiembroPlantelDTO } from "./equipos";

const apiClient = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import {
  clavesEquipos,
  crearEquipo,
  desasignarJugador,
  editarEquipo,
  editarMiembro,
  eliminarEquipo,
  asignarJugador,
  listarEquipos,
  listarPlantel,
  obtenerEquipo,
  posiciones,
  type AsignarJugadorDTO,
  type CrearEquipoDTO,
  type EditarMiembroDTO,
  type PosicionJugador,
} from "./equipos";

beforeEach(() => {
  apiClient.get.mockReset();
  apiClient.post.mockReset();
  apiClient.put.mockReset();
  apiClient.delete.mockReset();
});

describe("equipos", () => {
  it("lista los equipos del catálogo", async () => {
    apiClient.get.mockResolvedValue({ data: [{ id: "e1", nombreClub: "River Plate", entrenador: null, activo: true }] });

    await expect(listarEquipos()).resolves.toHaveLength(1);
    expect(apiClient.get).toHaveBeenCalledWith("/equipos");
  });

  it("obtiene un equipo por id", async () => {
    apiClient.get.mockResolvedValue({ data: { id: "e1", nombreClub: "River Plate", entrenador: null, activo: true } });

    await expect(obtenerEquipo("e1")).resolves.toMatchObject({ nombreClub: "River Plate" });
    expect(apiClient.get).toHaveBeenCalledWith("/equipos/e1");
  });

  it("lista el plantel de un equipo", async () => {
    const miembro: MiembroPlantelDTO = {
      id: "j1",
      nombre: "Lucía",
      apellido: "Álvarez",
      fechaNacimiento: "1999-04-12",
      posicion: "ARMADOR",
      dorsal: 7,
      activo: true,
    };
    apiClient.get.mockResolvedValue({ data: [miembro] });

    await expect(listarPlantel("e1")).resolves.toEqual([miembro]);
    expect(apiClient.get).toHaveBeenCalledWith("/equipos/e1/jugadores");
  });

  it("usa claves de consulta estables por equipo y plantel", () => {
    expect(clavesEquipos.todas).toEqual(["equipos"]);
    expect(clavesEquipos.equipo("e1")).toEqual(["equipos", "e1"]);
    expect(clavesEquipos.plantel("e1")).toEqual(["equipos", "e1", "plantel"]);
  });

  it("expone las posiciones del dominio del backend con su etiqueta", () => {
    const valores: PosicionJugador[] = posiciones.map((item) => item.value);
    expect(valores).toEqual([
      "ARMADOR",
      "PUNTA_RECEPTOR",
      "OPUESTO",
      "CENTRAL",
      "LIBERO",
    ]);
    expect(posiciones.find((item) => item.value === "LIBERO")?.label).toBe("Líbero");
  });
});

describe("escrituras de equipos", () => {
  it("crearEquipo envía el cuerpo de CrearEquipoDTO a POST /equipos", async () => {
    const pedido: CrearEquipoDTO = {
      nombreClub: "River Plate",
      entrenador: "Marcelo Gallardo",
      jugadores: [
        { nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12", posicion: "ARMADOR", dorsal: 7 },
      ],
    };
    apiClient.post.mockResolvedValue({ data: { id: "e1", nombreClub: "River Plate", entrenador: "Marcelo Gallardo", activo: true } });

    await expect(crearEquipo(pedido)).resolves.toMatchObject({ id: "e1" });
    expect(apiClient.post).toHaveBeenCalledWith("/equipos", pedido);
  });

  it("editarEquipo envía EditarEquipoDTO a PUT /equipos/{id}", async () => {
    const pedido = { nombreClub: "River Plate", entrenador: null };
    apiClient.put.mockResolvedValue({ data: { id: "e1", nombreClub: "River Plate", entrenador: null, activo: true } });

    await expect(editarEquipo("e1", pedido)).resolves.toMatchObject({ nombreClub: "River Plate" });
    expect(apiClient.put).toHaveBeenCalledWith("/equipos/e1", pedido);
  });

  it("eliminarEquipo hace DELETE /equipos/{id} y espera sin cuerpo", async () => {
    apiClient.delete.mockResolvedValue({ data: null });

    await expect(eliminarEquipo("e1")).resolves.toBeUndefined();
    expect(apiClient.delete).toHaveBeenCalledWith("/equipos/e1");
  });

  it("asignarJugador envía AsignarJugadorDTO a POST /equipos/{id}/jugadores", async () => {
    const pedido: AsignarJugadorDTO = { jugadorId: "j1", dorsal: 9, posicion: "OPUESTO" };
    const miembro: MiembroPlantelDTO = {
      id: "j1",
      nombre: "Lucía",
      apellido: "Álvarez",
      fechaNacimiento: "1999-04-12",
      posicion: "OPUESTO",
      dorsal: 9,
      activo: true,
    };
    apiClient.post.mockResolvedValue({ data: miembro });

    await expect(asignarJugador("e1", pedido)).resolves.toMatchObject({ dorsal: 9 });
    expect(apiClient.post).toHaveBeenCalledWith("/equipos/e1/jugadores", pedido);
  });

  it("editarMiembro envía EditarMiembroDTO a PUT /equipos/{id}/jugadores/{jugadorId}", async () => {
    const pedido: EditarMiembroDTO = { dorsal: 4, posicion: "LIBERO" };
    apiClient.put.mockResolvedValue({ data: { dorsal: 4, posicion: "LIBERO" } });

    await expect(editarMiembro("e1", "j1", pedido)).resolves.toMatchObject({ dorsal: 4 });
    expect(apiClient.put).toHaveBeenCalledWith("/equipos/e1/jugadores/j1", pedido);
  });

  it("desasignarJugador hace DELETE /equipos/{id}/jugadores/{jugadorId}", async () => {
    apiClient.delete.mockResolvedValue({ data: null });

    await expect(desasignarJugador("e1", "j1")).resolves.toBeUndefined();
    expect(apiClient.delete).toHaveBeenCalledWith("/equipos/e1/jugadores/j1");
  });
});
