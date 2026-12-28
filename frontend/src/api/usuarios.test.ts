import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));

import { crearPlanillero, type PlanilleroCreadoDTO } from "./usuarios";

beforeEach(() => {
  apiClient.post.mockReset();
});

const pedido = {
  nombre: "Ana",
  apellido: "Peralta",
  dni: "30123456",
  telefono: "3415551234",
  email: "ana@voleytrack.com",
};

describe("usuarios", () => {
  it("crearPlanillero envía PlanilleroDTO a POST /usuarios/planilleros y devuelve la clave temporal", async () => {
    const creado: PlanilleroCreadoDTO = {
      id: 7,
      ...pedido,
      passwordTemporal: "temporal-1a2b",
    };
    apiClient.post.mockResolvedValue({ data: creado });

    await expect(crearPlanillero(pedido)).resolves.toMatchObject({
      id: 7,
      passwordTemporal: "temporal-1a2b",
    });
    expect(apiClient.post).toHaveBeenCalledWith("/usuarios/planilleros", pedido);
  });

  it("propaga el error del backend para que la UI muestre su mensaje", async () => {
    apiClient.post.mockRejectedValue(new Error("El email ya está registrado"));

    await expect(crearPlanillero(pedido)).rejects.toThrow("El email ya está registrado");
  });
});
