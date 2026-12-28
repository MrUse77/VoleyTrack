import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findBoundaryViolations } from "../../boundary";

// F4-3: las pantallas públicas consumen la capa de datos; ninguna importa los
// fixtures en tiempo de ejecución. La regla se fuerza escaneando el código
// fuente de la carpeta (los módulos de datos van por src/api, los datos de
// prueba viven en archivos *.test.* y en datosPrueba.ts). Las páginas de
// torneos quedan fuera del MVP: se mantienen sobre fixtures hasta F4-6.
const EXCLUIDAS = /^Tournament/;

const publicDir = join(process.cwd(), "src", "features", "public");
const archivos = readdirSync(publicDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
  .filter((entry) => !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".test.tsx"))
  .filter((entry) => entry.name !== "datosPrueba.ts" && !EXCLUIDAS.test(entry.name))
  .map((entry) => join(publicDir, entry.name));

// Solo tipos está permitido: las importaciones `import type` se borran en la
// compilación, así que se quitan del escaneo (incluidos los bloques
// multilínea) antes de buscar importaciones de valor.
function sinTipos(fuente: string): string {
  return fuente
    .replace(/import\s+type\s*\{[^}]*\}[\s\S]*?from\s*["'][^"']*["'];?/g, "")
    .replace(/import\s+type\s+[^;]*from\s*["'][^"']*["'];?/g, "");
}

const IMPORTA_FIXTURES = /(?:from|import)\s*["'][^"']*fixtures(?:\/[^"']*)?["']/;

describe("pantallas públicas sin fixtures", () => {
  it("no importa los fixtures en tiempo de ejecución", () => {
    const infractores = archivos.filter((archivo) =>
      IMPORTA_FIXTURES.test(sinTipos(readFileSync(archivo, "utf8"))),
    );

    expect(infractores).toEqual([]);
  });

  it("la frontera sigue sin violaciones (transporte y persistencia solo en la capa de datos)", () => {
    expect(findBoundaryViolations(join(process.cwd(), "src"))).toEqual([]);
  });
});
