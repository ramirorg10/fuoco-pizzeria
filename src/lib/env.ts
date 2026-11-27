import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ message: "NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida" }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(20, { message: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY falta o es demasiado corta" }),
});

export type PublicEnv = z.infer<typeof envSchema>;

/**
 * Valida las variables públicas de Supabase. Las variables NEXT_PUBLIC_* se
 * leen de forma literal para que Next.js pueda incrustarlas en el build.
 * Acepta la clave antigua `ANON_KEY` como alternativa.
 */
export function getPublicEnv(): PublicEnv {
  const parsed = envSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });

  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Configuración de Supabase incompleta: ${detail}. Revisa .env.example.`);
  }

  return parsed.data;
}
