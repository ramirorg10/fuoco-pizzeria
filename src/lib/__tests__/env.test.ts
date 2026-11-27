import { afterEach, describe, expect, it, vi } from "vitest";

import { getPublicEnv } from "@/lib/env";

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

  it("explica qué falta sin mostrar valores", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "no-es-url");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", undefined);
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida/);
  });
});
