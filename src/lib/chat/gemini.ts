import "server-only";

import { z } from "zod";

import { CHAT_MESSAGES, MAX_ORDER_LINES, MAX_ORDER_QUANTITY } from "./schema";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_TIMEOUT_MS = 25_000;

/**
 * Propuesta de pedido tal como la arma el modelo: solo ids y cantidades. El servidor la valida
 * contra la carta real antes de mostrarla (ver `resolveOrderProposal`).
 */
const modelOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(64),
        quantity: z.number().int().min(1).max(MAX_ORDER_QUANTITY),
      }),
    )
    .min(1)
    .max(MAX_ORDER_LINES),
});

export type ModelOrder = z.infer<typeof modelOrderSchema>;

/** Respuesta del modelo ya interpretada (antes de validar el pedido contra la carta). */
export type ModelReply = { answer: string; needsWaiter: boolean; order?: ModelOrder };

const FALLBACK: ModelReply = { answer: CHAT_MESSAGES.fallback, needsWaiter: true };

const geminiEnvelopeSchema = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z.object({ parts: z.array(z.object({ text: z.string().optional() })).default([]) }).optional(),
      }),
    )
    .min(1),
});

const modelAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(1200),
  needsWaiter: z.boolean(),
  // Un pedido mal formado no invalida la respuesta: se descarta y queda solo el texto.
  order: modelOrderSchema.optional().catch(undefined),
});

/** Motivo por el que una respuesta de Gemini cae al mensaje de respaldo (va a los logs). */
export type GeminiFailure = "bad_envelope" | `finish:${string}` | "empty" | "bad_json" | "bad_shape";

/** Solo identificadores de la API (p. ej. SAFETY, INVALID_ARGUMENT): nunca texto libre. */
function safeCode(value: unknown): string {
  return typeof value === "string" && /^[A-Z][A-Z0-9_]{0,39}$/.test(value) ? value : "OTHER";
}

/** Interpreta la respuesta de Gemini; devuelve la respuesta o el motivo del fallo. */
function interpret(payload: unknown): { ok: true; reply: ModelReply } | { ok: false; reason: GeminiFailure } {
  const envelope = geminiEnvelopeSchema.safeParse(payload);
  if (!envelope.success) return { ok: false, reason: "bad_envelope" };

  const candidate = envelope.data.candidates[0];
  if (candidate.finishReason && !["STOP", "MAX_TOKENS"].includes(candidate.finishReason)) {
    return { ok: false, reason: `finish:${safeCode(candidate.finishReason)}` };
  }
  const text = (candidate.content?.parts ?? []).map((part) => part.text ?? "").join("").trim();
  if (!text) return { ok: false, reason: "empty" };

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // JSON inválido (p. ej. cortado por MAX_TOKENS): no se muestra texto a medias.
    return { ok: false, reason: "bad_json" };
  }
  const answer = modelAnswerSchema.safeParse(json);
  if (!answer.success) return { ok: false, reason: "bad_shape" };
  const { order, ...rest } = answer.data;
  return { ok: true, reply: order ? { ...rest, order } : rest };
}

/**
 * Convierte la respuesta cruda de Gemini en una respuesta para el cliente. Ante cualquier cosa
 * inesperada (bloqueo, JSON roto, campos faltantes) devuelve el mensaje amable con el mozo y
 * registra un motivo corto (sin texto del usuario ni del modelo).
 */
export function parseGeminiResponse(payload: unknown): ModelReply {
  const result = interpret(payload);
  if (result.ok) return result.reply;
  console.error("gemini", result.reason);
  return FALLBACK;
}

/** `error.status` de una respuesta de error de Google (p. ej. INVALID_ARGUMENT), sin el mensaje. */
async function errorStatus(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    const status = (body as { error?: { status?: unknown } } | null)?.error?.status;
    return status === undefined ? null : safeCode(status);
  } catch {
    return null;
  }
}

type AskOptions = {
  apiKey: string;
  model: string;
  body: unknown;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

/** Llama a la API REST de Gemini con timeout. Nunca lanza ni registra la clave. */
export async function askGemini({ apiKey, model, body, timeoutMs = GEMINI_TIMEOUT_MS, fetchImpl = fetch }: AskOptions): Promise<ModelReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${GEMINI_BASE_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      const status = await errorStatus(response);
      if (status) console.error("gemini", response.status, status);
      else console.error("gemini", response.status);
      return FALLBACK;
    }
    return parseGeminiResponse(await response.json());
  } catch (error) {
    const reason = controller.signal.aborted ? "timeout" : error instanceof Error ? error.name : "error";
    console.error("gemini", reason);
    return FALLBACK;
  } finally {
    clearTimeout(timer);
  }
}
