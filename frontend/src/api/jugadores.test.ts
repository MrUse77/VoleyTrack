import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import {
  clavesJugadores,
  crearJugador,
  editarJugador,
  eliminarJugador,
  listarJugadores,
  obtenerJugador,
} from "./jugadores";

beforeEach(() => {
  apiClient.get.mockReset();
  apiClient.post.mockReset();
  apiClient.put.mockReset();
  apiClient.delete.mockReset();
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

describe("escrituras de jugadores", () => {
  it("crearJugador envía CrearJugadorDTO a POST /jugadores", async () => {
    const pedido = { nombre: "Lucía", apellido: "Álvarez", fechaNacimiento: "1999-04-12" };
    apiClient.post.mockResolvedValue({ data: { id: "j1", ...pedido, activo: true } });

    await expect(crearJugador(pedido)).resolves.toMatchObject({ id: "j1" });
    expect(apiClient.post).toHaveBeenCalledWith("/jugadores", pedido);
  });

  it("editarJugador envía EditarJugadorDTO a PUT /jugadores/{id}", async () => {
    const pedido = { nombre: "Lucía", apellido: "Gómez", fechaNacimiento: "1999-04-12" };
    apiClient.put.mockResolvedValue({ data: { id: "j1", ...pedido, activo: true } });

    await expect(editarJugador("j1", pedido)).resolves.toMatchObject({ apellido: "Gómez" });
    expect(apiClient.put).toHaveBeenCalledWith("/jugadores/j1", pedido);
  });

  it("eliminarJugador hace DELETE /jugadores/{id} y espera sin cuerpo", async () => {
    apiClient.delete.mockResolvedValue({ data: null });

    await expect(eliminarJugador("j1")).resolves.toBeUndefined();
    expect(apiClient.delete).toHaveBeenCalledWith("/jugadores/j1");
  });
});
