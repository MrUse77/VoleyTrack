import { describe, expect, it } from "vitest";
import { queryClient } from "./queryClient";

describe("queryClient", () => {
  it("configura reintentos conservadores por defecto", () => {
    const opciones = queryClient.getDefaultOptions();
    expect(opciones.queries?.retry).toBe(1);
    expect(opciones.queries?.refetchOnWindowFocus).toBe(false);
    expect(opciones.mutations?.retry).toBe(0);
  });
});
