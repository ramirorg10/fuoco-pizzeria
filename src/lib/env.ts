import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ message: "NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida" }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(20, { message: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY falta o es demasiado corta" }),
});

const optionalEnvSchema = z.object({
  DEMO_TABLE_TOKEN: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional()
    .catch(undefined),
  NEXT_PUBLIC_SITE_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, ""))
    .optional()
    .catch(undefined),
  /** Variable de sistema de Vercel (dominio de producción, sin protocolo). Disponible en el build. */
  VERCEL_PROJECT_PRODUCTION_URL: z
    .string()
    .max(253)
    .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i)
    .optional()
    .catch(undefined),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type OptionalEnv = z.infer<typeof optionalEnvSchema>;

/**
 * Variables obligatorias de Supabase. Las NEXT_PUBLIC_* se leen de forma literal
 * para que Next.js pueda incrustarlas en el build del cliente.
 * Acepta la clave antigua NEXT_PUBLIC_SUPABASE_ANON_KEY como alternativa.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Configuración de Supabase incompleta: ${detail}. Revisá .env.example.`);
  }

  return parsed.data;
}

/** Variables opcionales: si tienen un formato inválido se ignoran (y se usa el comportamiento por defecto). */
export function getOptionalEnv(): OptionalEnv {
  return optionalEnvSchema.parse({
    DEMO_TABLE_TOKEN: process.env.DEMO_TABLE_TOKEN || undefined,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL || undefined,
  });
}
