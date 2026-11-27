import { getOptionalEnv } from "@/lib/env";

export const LOCAL_SITE_URL = "http://localhost:3000";

/**
 * URL base para resolver las URLs absolutas de metadata (Open Graph, íconos).
 * Orden: NEXT_PUBLIC_SITE_URL → dominio de producción de Vercel → localhost.
 * Recibe valores ya validados por `getOptionalEnv()`.
 */
export function resolveMetadataBase(input: { siteUrl?: string; vercelProductionHost?: string }): URL {
  if (input.siteUrl) return new URL(input.siteUrl);
  if (input.vercelProductionHost) return new URL(`https://${input.vercelProductionHost}`);
  return new URL(LOCAL_SITE_URL);
}

export function getMetadataBase(): URL {
  const env = getOptionalEnv();
  return resolveMetadataBase({ siteUrl: env.NEXT_PUBLIC_SITE_URL, vercelProductionHost: env.VERCEL_PROJECT_PRODUCTION_URL });
}
