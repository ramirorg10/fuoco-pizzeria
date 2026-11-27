import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_GEMINI_MODEL, getGeminiEnv } from "@/lib/chat/env";

// `server-only` lanza fuera de un bundle de servidor; en los tests no hay bundler.
vi.mock("server-only", () => ({}));

afterEach(() => vi.unstubAllEnvs());

describe("getGeminiEnv", () => {
  it("sin variables: sin clave y modelo por defecto", () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");
    expect(getGeminiEnv()).toEqual({ GEMINI_API_KEY: undefined, GEMINI_MODEL: DEFAULT_GEMINI_MODEL });
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
  });

  it("lee la clave y un modelo válido", () => {
    vi.stubEnv("GEMINI_API_KEY", "clave-de-prueba-123");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.8-flash");
    expect(getGeminiEnv()).toEqual({ GEMINI_API_KEY: "clave-de-prueba-123", GEMINI_MODEL: "gemini-3.8-flash" });
  });

  it.each(["../../otra-ruta", "gemini 2.5", "modelo?key=x", "A".repeat(80)])(
    "ignora un modelo inválido (%j) y usa el de por defecto",
    (model) => {
      vi.stubEnv("GEMINI_MODEL", model);
      expect(getGeminiEnv().GEMINI_MODEL).toBe(DEFAULT_GEMINI_MODEL);
    },
  );

  it("una clave demasiado corta se trata como ausente", () => {
    vi.stubEnv("GEMINI_API_KEY", "corta");
    expect(getGeminiEnv().GEMINI_API_KEY).toBeUndefined();
  });
});
