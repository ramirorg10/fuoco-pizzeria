import { afterEach, describe, expect, it, vi } from "vitest";

import { getOptionalEnv, getPublicEnv } from "@/lib/env";

afterEach(() => vi.unstubAllEnvs());

describe("getPublicEnv", () => {
  it("devuelve las variables válidas", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_1234567890abcdef");
    expect(getPublicEnv().NEXT_PUBLIC_SUPABASE_URL).toBe("https://abc.supabase.co");
  });

  it("acepta la clave anon antigua", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9");
    expect(getPublicEnv().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toMatch(/^eyJ/);
  });

  it("valida las opcionales e ignora formatos inválidos", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    vi.stubEnv("DEMO_TABLE_TOKEN", "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fuoco.vercel.app/");
    expect(getOptionalEnv()).toEqual({
      DEMO_TABLE_TOKEN: "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c",
      NEXT_PUBLIC_SITE_URL: "https://fuoco.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
    });
    vi.stubEnv("DEMO_TABLE_TOKEN", "mesa-1");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "javascript:alert(1)");
    expect(getOptionalEnv()).toEqual({
      DEMO_TABLE_TOKEN: undefined,
      NEXT_PUBLIC_SITE_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
    });
    vi.stubEnv("DEMO_TABLE_TOKEN", "");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getOptionalEnv()).toEqual({
      DEMO_TABLE_TOKEN: undefined,
      NEXT_PUBLIC_SITE_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: undefined,
    });
  });

  it("lee el dominio de producción de Vercel y descarta valores con protocolo o ruta", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "fuoco.vercel.app");
    expect(getOptionalEnv().VERCEL_PROJECT_PRODUCTION_URL).toBe("fuoco.vercel.app");
    for (const bad of ["https://fuoco.vercel.app", "fuoco.vercel.app/x", "localhost", "evil.com@x.y z"]) {
      vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", bad);
      expect(getOptionalEnv().VERCEL_PROJECT_PRODUCTION_URL).toBeUndefined();
    }
  });

  it("explica qué falta sin mostrar valores", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "no-es-url");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", undefined);
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida/);
  });
});
