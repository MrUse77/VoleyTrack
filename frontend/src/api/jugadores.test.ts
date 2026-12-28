import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import { clavesJugadores, listarJugadores, obtenerJugador } from "./jugadores";

beforeEach(() => {
  apiClient.get.mockReset();
});

describe("jugadores", () => {
  it("lista los jugadores del catálogo", async () => {
    apiClient.get.mockResolvedValue({
      data: [{ id: "j1", nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12", activo: true }],
    });

    await expect(listarJugadores()).resolves.toHaveLength(1);
    expect(apiClient.get).toHaveBeenCalledWith("/jugadores");
  });

  it("obtiene un jugador por id", async () => {
    apiClient.get.mockResolvedValue({
      data: { id: "j1", nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12", activo: true },
    });

    await expect(obtenerJugador("j1")).resolves.toMatchObject({ apellido: "Álvarez" });
    expect(apiClient.get).toHaveBeenCalledWith("/jugadores/j1");
  });

  it("usa claves de consulta estables", () => {
    expect(clavesJugadores.todos).toEqual(["jugadores"]);
    expect(clavesJugadores.jugador("j1")).toEqual(["jugadores", "j1"]);
  });
});
