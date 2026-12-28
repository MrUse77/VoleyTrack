import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MiembroPlantelDTO } from "./equipos";

const apiClient = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import {
  clavesEquipos,
  listarEquipos,
  listarPlantel,
  obtenerEquipo,
} from "./equipos";

beforeEach(() => {
  apiClient.get.mockReset();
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
});
