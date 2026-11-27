import "server-only";

import { headers } from "next/headers";

/**
 * URL pública de la app para generar los QR. Usa NEXT_PUBLIC_SITE_URL si está
 * definida (recomendado en producción) y si no, la cabecera Host de la petición.
 */
export async function getSiteUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured && /^https?:\/\/[^/]+/.test(configured)) return configured.replace(/\/+$/, "");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
