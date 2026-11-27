import "server-only";

import { z } from "zod";

import { CHAT_MESSAGES, type ChatReply } from "./schema";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";
export const GEMINI_TIMEOUT_MS = 12_000;

const FALLBACK: ChatReply = { answer: CHAT_MESSAGES.fallback, needsWaiter: true };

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
});

/**
 * Convierte la respuesta cruda de Gemini en una respuesta para el cliente. Ante cualquier cosa
 * inesperada (bloqueo, JSON roto, campos faltantes) devuelve el mensaje amable con el mozo.
 */
export function parseGeminiResponse(payload: unknown): ChatReply {
  const envelope = geminiEnvelopeSchema.safeParse(payload);
  if (!envelope.success) return FALLBACK;

  const candidate = envelope.data.candidates[0];
  if (candidate.finishReason && !["STOP", "MAX_TOKENS"].includes(candidate.finishReason)) return FALLBACK;
  const text = (candidate.content?.parts ?? []).map((part) => part.text ?? "").join("").trim();
  if (!text) return FALLBACK;

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // JSON inválido (p. ej. cortado por MAX_TOKENS): no se muestra texto a medias.
    return FALLBACK;
  }
  const answer = modelAnswerSchema.safeParse(json);
  return answer.success ? answer.data : FALLBACK;
}

type AskOptions = {
  apiKey: string;
  model: string;
  body: unknown;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

/** Llama a la API REST de Gemini con timeout. Nunca lanza ni registra la clave. */
export async function askGemini({ apiKey, model, body, timeoutMs = GEMINI_TIMEOUT_MS, fetchImpl = fetch }: AskOptions): Promise<ChatReply> {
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
      console.error("gemini", response.status);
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
