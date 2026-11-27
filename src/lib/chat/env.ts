import "server-only";

import { z } from "zod";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

const geminiEnvSchema = z.object({
  /** Clave de la API de Gemini. Solo servidor: nunca con prefijo NEXT_PUBLIC_. */
  GEMINI_API_KEY: z.string().trim().min(10).max(200).optional().catch(undefined),
  /** Modelo de Gemini; solo letras, números, puntos y guiones (va en la ruta de la URL). */
  GEMINI_MODEL: z
    .string()
    .regex(/^[a-z0-9][a-z0-9.-]{1,63}$/)
    .default(DEFAULT_GEMINI_MODEL)
    .catch(DEFAULT_GEMINI_MODEL),
});

export type GeminiEnv = z.infer<typeof geminiEnvSchema>;

/**
 * Configuración del asistente de la carta (opcional). Sin clave el chat responde que no está
 * disponible y ofrece llamar al mozo. Llamar solo desde el servidor.
 */
export function getGeminiEnv(): GeminiEnv {
  return geminiEnvSchema.parse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: process.env.GEMINI_MODEL || undefined,
  });
}
