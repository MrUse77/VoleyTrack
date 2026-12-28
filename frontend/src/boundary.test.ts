import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { findBoundaryViolations, type BoundaryViolation } from "./boundary";

function scanWithFixtures(files: Record<string, string>): BoundaryViolation[] {
  const root = mkdtempSync(join(tmpdir(), "voleytrack-boundary-"));
  try {
    for (const [relativePath, content] of Object.entries(files)) {
      const absolutePath = join(root, relativePath);
      mkdirSync(dirname(absolutePath), { recursive: true });
      writeFileSync(absolutePath, content);
    }
    return findBoundaryViolations(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("application boundary", () => {
  it("keeps application source local-only", () => {
    expect(findBoundaryViolations()).toEqual([]);
  });

  describe("capa api permitida (src/api/**)", () => {
    it("permite transporte HTTP/WS y sessionStorage en el módulo de sesión", () => {
      const violations = scanWithFixtures({
        "api/http.ts": [
          'import axios from "axios";',
          "",
          "export const cliente = axios.create({ baseURL: \"/api\" });",
          "",
          "export function pedir(url: string) {",
          "  return cliente.get(url);",
          "}",
          "",
        ].join("\n"),
        "api/session.ts": [
          "export function leerClave(clave: string): string | null {",
          '  return window.sessionStorage.getItem(clave);',
          "}",
          "",
        ].join("\n"),
        "api/pizarra.ts": [
          "export function abrirCanal(url: string) {",
          "  return new WebSocket(url);",
          "}",
          "",
        ].join("\n"),
      });
      expect(violations).toEqual([]);
    });

    it("permite importar la capa api desde features y páginas", () => {
      const violations = scanWithFixtures({
        "api/session.ts": "export const valor = 1;\n",
        "features/ejemplo.ts": [
          'import { valor } from "../api/session";',
          "",
          "export const ejemplo = valor;",
          "",
        ].join("\n"),
        "pages/sub/ejemplo.tsx": [
          'import { pedir } from "../../api/http";',
          "",
          "export const ejemplo = pedir;",
          "",
        ].join("\n"),
      });
      expect(violations).toEqual([]);
    });
  });

  describe("violaciones fuera de la capa api", () => {
    it("detecta transporte de red (fetch/WebSocket) fuera de api", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": [
          "export async function pedirDatos() {",
          '  return fetch("/datos");',
          "}",
          "",
          "export function abrirCanal() {",
          '  return new WebSocket("/ws");',
          "}",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["network transport"]);
      expect(violations[0]?.line).toBe(2);
    });

    it("detecta axios fuera de api (identificador e import)", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": [
          'import axios from "axios";',
          "",
          "export const cliente = axios.create();",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual([
        "api import outside api layer",
        "network transport",
      ]);
    });

    it("detecta localStorage y cookies fuera de api", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": [
          "export function recordar() {",
          '  localStorage.setItem("clave", "valor");',
          "}",
          "",
          "export function rastrear() {",
          '  document.cookie = "a=1";',
          "}",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["browser persistence"]);
      expect(violations[0]?.line).toBe(2);
    });

    it("detecta sessionStorage fuera del módulo de sesión", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": [
          "export function leer() {",
          '  return sessionStorage.getItem("s");',
          "}",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual([
        "session storage outside session module",
      ]);
    });

    it("mantiene sessionStorage prohibido en módulos de api que no son el de sesión", () => {
      const violations = scanWithFixtures({
        "api/http.ts": [
          "export function leer() {",
          '  return sessionStorage.getItem("s");',
          "}",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual([
        "session storage outside session module",
      ]);
    });

    it("mantiene localStorage prohibido dentro de la capa api", () => {
      const violations = scanWithFixtures({
        "api/session.ts": [
          "export function recordar() {",
          '  localStorage.setItem("clave", "valor");',
          "}",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["browser persistence"]);
    });

    it("detecta nombres de guardia de autenticación fuera de api", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": "export function useAuth() { return null; }\n",
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["authentication guard"]);
    });

    it("detecta abstracciones de persistencia fuera de api", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": "export function createStorageService() { return null; }\n",
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["persistence abstraction"]);
    });

    it("detecta nombres de wrappers HTTP usados fuera de api", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": "export const apiClient = null;\n",
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["http wrapper name"]);
    });

    it("detecta imports con tokens de transporte que no resuelven a src/api", () => {
      const violations = scanWithFixtures({
        "pages/ejemplo.ts": [
          'import { valor } from "./api/session";',
          "",
          "export const ejemplo = valor;",
          "",
        ].join("\n"),
        "features/otro.ts": [
          'import cliente from "../api-legacy/http";',
          "",
          "export const ejemplo = cliente;",
          "",
        ].join("\n"),
      });
      expect(violations.map((violation) => violation.rule)).toEqual([
        "api import outside api layer",
        "api import outside api layer",
      ]);
      const archivos = new Set(violations.map((violation) => violation.file));
      expect(archivos).toEqual(new Set(["pages/ejemplo.ts", "features/otro.ts"]));
    });

    it("escanea también los comentarios", () => {
      const violations = scanWithFixtures({
        "features/ejemplo.ts": "// Pendiente: migrar esto a axios\nexport const dato = 1;\n",
      });
      expect(violations.map((violation) => violation.rule)).toEqual(["network transport"]);
    });
  });
});
