import { readdirSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type BoundaryViolation = {
  file: string;
  line: number;
  rule: string;
  source: string;
};

type BoundaryRule = {
  name: string;
  pattern: RegExp;
  allowedIn?: (relativeFile: string) => boolean;
  prepare?: (source: string) => string;
};

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx"]);
const IGNORED_FILES = new Set(["boundary.ts"]);
const IGNORED_TEST_FILE = /\.(?:test|spec)\.(?:ts|tsx)$/;

// Única capa con permiso de transporte/persistencia de token: src/api/**.
// El módulo de sesión es la única excepción de sessionStorage.
const API_LAYER = "api";
const SESSION_MODULE = `${API_LAYER}/session.ts`;

const inApiLayer = (relativeFile: string) =>
  relativeFile === API_LAYER || relativeFile.startsWith(`${API_LAYER}/`);

const RULES: BoundaryRule[] = [
  {
    name: "network transport",
    pattern: /\b(?:fetch|axios|WebSocket|EventSource)\b/i,
    allowedIn: inApiLayer,
  },
  {
    // Nombres de wrappers HTTP usados fuera de la capa api (los specifiers de
    // import permitidos se descartan antes de escanear).
    name: "http wrapper name",
    pattern: /\b(?:api|http)(?:Client|Service|Module)?\b/i,
    allowedIn: inApiLayer,
    prepare: blankImportSpecifiers,
  },
  {
    // localStorage, IndexedDB y cookies quedan prohibidos en todo el proyecto,
    // incluida la capa api; solo sessionStorage en el módulo de sesión.
    name: "browser persistence",
    pattern: /\b(?:localStorage|indexedDB|cookieStore|cookies?|cookie(?:Jar|Manager|Service)?|document\s*\.\s*cookie|setCookie|getCookie)\b/i,
  },
  {
    name: "session storage outside session module",
    pattern: /\bsessionStorage\b/i,
    allowedIn: (relativeFile) => relativeFile === SESSION_MODULE,
  },
  {
    name: "authentication guard",
    pattern: /\b(?:AuthGuard|ProtectedRoute|RequireAuth|requireAuth|authGuard|isAuthenticated|useAuth|withAuth|guardedRoute|auth(?:entication|orization)?\s*guard)\b/i,
    allowedIn: inApiLayer,
  },
  {
    name: "persistence abstraction",
    pattern: /\b(?:create|use|get|set)?(?:Persistence|Persisted|Repository|Storage|Cache)(?:Adapter|Service)?\b/i,
  },
];

const IMPORT_SPECIFIER_PATTERN = /\b(?:from|import)\s*(?:\(\s*)?["']([^"']+)["']/g;
const API_IMPORT_TOKEN = /(?:api|http|axios)/i;

function blankImportSpecifiers(source: string): string {
  return source.replace(/(\b(?:from|import)\s*(?:\(\s*)?)(["'])[^"']*\2/g, '$1""');
}

export function findBoundaryViolations(
  sourceRoot = fileURLToPath(new URL(".", import.meta.url)),
): BoundaryViolation[] {
  const apiLayerRoot = resolve(sourceRoot, API_LAYER);

  return sourceFiles(sourceRoot).flatMap((file) => {
    const source = readFileSync(file, "utf8");
    const relativeFile = relative(sourceRoot, file);

    if (IGNORED_FILES.has(relativeFile)) return [];

    const violations: BoundaryViolation[] = [];

    const apiImport = findApiImportViolation(source, relativeFile, file, apiLayerRoot);
    if (apiImport) violations.push(apiImport);

    for (const rule of RULES) {
      if (rule.allowedIn?.(relativeFile)) continue;
      const scanned = rule.prepare ? rule.prepare(source) : source;
      const match = rule.pattern.exec(scanned);
      if (!match) continue;
      const line = scanned.slice(0, match.index).split("\n").length;
      violations.push({
        file: relativeFile,
        line,
        rule: rule.name,
        source: source.split("\n")[line - 1].trim(),
      });
    }

    return violations;
  });
}

// Un import con tokens de transporte (api/http/axios) solo se permite si la
// ruta resuelve dentro de src/api (o si el archivo ya vive en la capa api).
function findApiImportViolation(
  source: string,
  relativeFile: string,
  absolutePath: string,
  apiLayerRoot: string,
): BoundaryViolation | null {
  if (inApiLayer(relativeFile)) return null;

  for (const match of source.matchAll(IMPORT_SPECIFIER_PATTERN)) {
    const specifier = match[1];
    if (!API_IMPORT_TOKEN.test(specifier)) continue;

    const resolved = resolve(dirname(absolutePath), specifier);
    const pathFromApiLayer = relative(apiLayerRoot, resolved);
    const resolvesIntoApiLayer =
      pathFromApiLayer === "" ||
      (!pathFromApiLayer.startsWith("..") && !isAbsolute(pathFromApiLayer));
    if (resolvesIntoApiLayer) continue;

    const line = source.slice(0, match.index ?? 0).split("\n").length;
    return {
      file: relativeFile,
      line,
      rule: "api import outside api layer",
      source: source.split("\n")[line - 1].trim(),
    };
  }

  return null;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sourceFiles(path);
      if (!SOURCE_EXTENSIONS.has(extname(entry.name)) || IGNORED_TEST_FILE.test(entry.name)) return [];
      return [path];
    })
    .sort();
}
