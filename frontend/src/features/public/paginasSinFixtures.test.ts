import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findBoundaryViolations } from "../../boundary";

// F4-3/F4-4/F4-5: las pantallas públicas, de administración y de scoring del
// MVP consumen la capa de datos; ninguna importa los fixtures en tiempo de
// ejecución. La regla se fuerza escaneando el código fuente de las carpetas
// (los módulos de datos van por src/api, los datos de prueba viven en archivos
// *.test.* y en datosPrueba.ts). Las páginas de torneos quedan fuera del MVP
// (F4-6): sus rutas y su navegación ya no existen, pero las pantallas siguen
// en el repo como exploración post-MVP sobre fixtures.
const EXCLUIDAS = /^(Tournament|AdminTournament)/;
// La consulta de los torneos admin también vive sobre fixtures: es parte de
// esa misma exploración post-MVP.
const EXCLUIDOS_POR_NOMBRE = new Set(["adminTournamentLookup.ts", "tournamentFormValues.ts"]);

function fuentes(dirName: "public" | "admin" | "scoring"): string[] {
  const dir = join(process.cwd(), "src", "features", dirName);
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
    .filter((entry) => !entry.name.endsWith(".test.ts") && !entry.name.endsWith(".test.tsx"))
    .filter((entry) => entry.name !== "datosPrueba.ts" && !EXCLUIDAS.test(entry.name) && !EXCLUIDOS_POR_NOMBRE.has(entry.name))
    .map((entry) => join(dir, entry.name));
}

const publicDir = fuentes("public");
const adminDir = fuentes("admin");
// El landing y el panel del planillero viven en src/pages, junto al shell.
const paginasRaiz = [
  join(process.cwd(), "src", "pages", "AdminPage.tsx"),
  join(process.cwd(), "src", "pages", "PlanilleroPage.tsx"),
];

// Solo tipos está permitido: las importaciones `import type` se borran en la
// compilación, así que se quitan del escaneo (incluidos los bloques
// multilínea) antes de buscar importaciones de valor.
function sinTipos(fuente: string): string {
  return fuente
    .replace(/import\s+type\s*\{[^}]*\}[\s\S]*?from\s*["'][^"']*["'];?/g, "")
    .replace(/import\s+type\s+[^;]*from\s*["'][^"']*["'];?/g, "");
}

const IMPORTA_FIXTURES = /(?:from|import)\s*["'][^"']*fixtures(?:\/[^"']*)?["']/;

describe("pantallas del MVP sin fixtures", () => {
  it("las pantallas públicas no importan los fixtures en tiempo de ejecución", () => {
    const infractores = publicDir.filter((archivo) =>
      IMPORTA_FIXTURES.test(sinTipos(readFileSync(archivo, "utf8"))),
    );

    expect(infractores).toEqual([]);
  });

  it("las pantallas de administración del MVP no importan los fixtures en tiempo de ejecución", () => {
    const infractores = [...adminDir, ...paginasRaiz].filter((archivo) =>
      IMPORTA_FIXTURES.test(sinTipos(readFileSync(archivo, "utf8"))),
    );

    expect(infractores).toEqual([]);
  });

  it("las pantallas de scoring del MVP no importan los fixtures en tiempo de ejecución", () => {
    const infractores = fuentes("scoring").filter((archivo) =>
      IMPORTA_FIXTURES.test(sinTipos(readFileSync(archivo, "utf8"))),
    );

    expect(infractores).toEqual([]);
  });

  it("la frontera sigue sin violaciones (transporte y persistencia solo en la capa de datos)", () => {
    expect(findBoundaryViolations(join(process.cwd(), "src"))).toEqual([]);
  });
});
