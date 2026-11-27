import { describe, expect, it } from "vitest";

import { isAuthPath, isProtectedPath, safeNextPath } from "@/lib/routes";

describe("isProtectedPath", () => {
  it.each(["/panel", "/panel/", "/panel/ajustes"])("protege %s", (path) => {
    expect(isProtectedPath(path)).toBe(true);
  });

  it.each(["/", "/login", "/panelx", "/otro/panel"])("no protege %s", (path) => {
    expect(isProtectedPath(path)).toBe(false);
  });
});

describe("isAuthPath", () => {
  it("reconoce solo el login (no hay registro público)", () => {
    expect(isAuthPath("/login")).toBe(true);
    expect(isAuthPath("/registro")).toBe(false);
    expect(isAuthPath("/loginx")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("acepta rutas internas con query", () => {
    expect(safeNextPath("/panel/ajustes?tab=1")).toBe("/panel/ajustes?tab=1");
  });

  it.each([
    ["//evil.com", "/panel"],
    ["/\\evil.com", "/panel"],
    ["https://evil.com", "/panel"],
    ["javascript:alert(1)", "/panel"],
    ["", "/panel"],
    [undefined, "/panel"],
    [42, "/panel"],
    ["/ok\nSet-Cookie:x", "/panel"],
    ["/" + "a".repeat(600), "/panel"],
  ])("rechaza %j", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it("usa el fallback indicado", () => {
    expect(safeNextPath(null, "/inicio")).toBe("/inicio");
  });
});
