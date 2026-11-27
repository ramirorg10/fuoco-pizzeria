import { afterEach, describe, expect, it, vi } from "vitest";

import { LOCAL_SITE_URL, getMetadataBase, resolveMetadataBase } from "@/lib/metadata-base";

afterEach(() => vi.unstubAllEnvs());

describe("resolveMetadataBase", () => {
  it("prefiere NEXT_PUBLIC_SITE_URL", () => {
    const base = resolveMetadataBase({ siteUrl: "https://fuoco.com.ar", vercelProductionHost: "fuoco.vercel.app" });
    expect(base.href).toBe("https://fuoco.com.ar/");
  });

  it("si no hay URL configurada usa el dominio de producción de Vercel con https", () => {
    expect(resolveMetadataBase({ vercelProductionHost: "fuoco.vercel.app" }).href).toBe("https://fuoco.vercel.app/");
  });

  it("sin ninguna de las dos cae en localhost", () => {
    expect(resolveMetadataBase({}).href).toBe(`${LOCAL_SITE_URL}/`);
    expect(resolveMetadataBase({ siteUrl: "", vercelProductionHost: "" }).href).toBe(`${LOCAL_SITE_URL}/`);
  });
});

describe("getMetadataBase", () => {
  it("lee las variables de entorno validadas e ignora las inválidas", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "javascript:alert(1)");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "fuoco.vercel.app");
    expect(getMetadataBase().href).toBe("https://fuoco.vercel.app/");

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://fuoco.com.ar/");
    expect(getMetadataBase().href).toBe("https://fuoco.com.ar/");

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "https://no-va-con-protocolo.app");
    expect(getMetadataBase().href).toBe(`${LOCAL_SITE_URL}/`);
  });
});
