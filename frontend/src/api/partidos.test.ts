import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PartidoDTO } from "./partidos";

const apiClient = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("./http", () => ({ apiClient }));
vi.mock("./pizarra", () => ({}));

import {
  clavesPartidos,
  listarPartidos,
  obtenerEquiposPartido,
  obtenerInicioPartido,
  obtenerPizarra,
} from "./partidos";

beforeEach(() => {
  apiClient.get.mockReset();
});

const partido: PartidoDTO = {
  id: "p1",
  equipoLocalId: "e1",
  equipoLocalNombre: "River Plate",
  equipoVisitanteId: "e2",
  equipoVisitanteNombre: "Boca Juniors",
  fechaHora: "2026-03-15T20:30:00",
  estado: "EN_CURSO",
};

describe("partidos", () => {
  it("lista los partidos sin filtros", async () => {
    apiClient.get.mockResolvedValue({ data: [partido] });

    await expect(listarPartidos()).resolves.toHaveLength(1);
    expect(apiClient.get).toHaveBeenCalledWith("/partidos", { params: {} });
  });

  it("lista los partidos con estado y fecha del listado público", async () => {
    apiClient.get.mockResolvedValue({ data: [] });

    await listarPartidos({ estado: "EN_CURSO", fecha: "2026-03-15" });
    expect(apiClient.get).toHaveBeenCalledWith("/partidos", {
      params: { estado: "EN_CURSO", fecha: "2026-03-15" },
    });
  });

  it("obtiene el detalle, la pizarra, las estadísticas y los datos de inicio", async () => {
    apiClient.get.mockResolvedValue({ data: { ok: true } });

    await obtenerPizarra("p1");
    expect(apiClient.get).toHaveBeenLastCalledWith("/partidos/p1/pizarra");

    await obtenerEquiposPartido("p1");
    expect(apiClient.get).toHaveBeenLastCalledWith("/partidos/p1/equipos");

    await obtenerInicioPartido("p1");
    expect(apiClient.get).toHaveBeenLastCalledWith("/partidos/p1/inicio");
  });

  it("usa claves de consulta estables por partido", () => {
    expect(clavesPartidos.partido("p1")).toEqual(["partidos", "p1"]);
    expect(clavesPartidos.pizarra("p1")).toEqual(["partidos", "p1", "pizarra"]);
    expect(clavesPartidos.todas({ estado: "EN_CURSO" })).toEqual(["partidos", "EN_CURSO", null]);
    expect(clavesPartidos.todas()).toEqual(["partidos", null, null]);
  });
});
