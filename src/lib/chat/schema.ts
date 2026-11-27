import { z } from "zod";

export const MAX_CHAT_MESSAGE = 500;
export const MAX_CHAT_HISTORY = 10;

/** Un turno previo de la conversación (lo guarda el cliente; el servidor no tiene estado). */
export const chatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(1200),
});

export const chatRequestSchema = z.object({
  message: z
    .string({ message: "Escribí tu pregunta" })
    .trim()
    .min(1, { message: "Escribí tu pregunta" })
    .max(MAX_CHAT_MESSAGE, { message: `Máximo ${MAX_CHAT_MESSAGE} caracteres` }),
  history: z.array(chatTurnSchema).max(MAX_CHAT_HISTORY).default([]),
});

export type ChatTurn = z.infer<typeof chatTurnSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Respuesta del asistente al cliente. */
export const chatReplySchema = z.object({
  answer: z.string().trim().min(1).max(1200),
  needsWaiter: z.boolean(),
  /** El asistente no está configurado o no responde: solo queda el mozo. */
  unavailable: z.boolean().optional(),
});

export type ChatReply = z.infer<typeof chatReplySchema>;

export const CHAT_MESSAGES = {
  fallback: "Ahora no puedo responderte. Si querés, le paso tu pregunta al mozo.",
  unavailable: "El asistente no está disponible en este momento. Podés preguntarle al mozo.",
  rateLimited: "Hiciste muchas preguntas seguidas. Esperá un minuto o preguntale al mozo.",
  invalid: "No entendimos el mensaje. Escribí tu pregunta en hasta 500 caracteres.",
  invalidTable: "Este QR ya no es válido. Pedile al mozo uno nuevo.",
} as const;
