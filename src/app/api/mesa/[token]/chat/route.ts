import { NextResponse } from "next/server";

import { getGeminiEnv } from "@/lib/chat/env";
import { askGemini } from "@/lib/chat/gemini";
import { resolveOrderProposal } from "@/lib/chat/order";
import { buildGeminiRequest } from "@/lib/chat/prompt";
import { chatRateLimiter } from "@/lib/chat/rate-limit";
import { CHAT_MESSAGES, chatRequestSchema, type ChatReply } from "@/lib/chat/schema";
import { tableTokenSchema } from "@/lib/menu/types";
import { getTableState } from "@/lib/table/queries";

export const runtime = "nodejs";
/**
 * Segundos que la plataforma deja correr la función (Vercel lo lee del build). Tiene que
 * superar GEMINI_TIMEOUT_MS (25 s) para que el corte y la respuesta amable sean nuestros.
 */
export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };
/** Un mensaje de 500 caracteres y 10 turnos entran de sobra en 32 KB. */
const MAX_BODY_BYTES = 32 * 1024;

/**
 * Lee el cuerpo como texto cortando en cuanto supera `limit` bytes. No confía en
 * `Content-Length` (puede faltar, por ejemplo con `Transfer-Encoding: chunked`).
 * Devuelve null si se pasó del tope.
 */
async function readBodyWithLimit(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function reply(body: ChatReply, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * Asistente de la carta para el cliente de una mesa. Responde solo con la carta (sin stock)
 * usando Gemini; si no sabe o algo falla, ofrece llamar al mozo.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/mesa/[token]/chat">) {
  const { token } = await ctx.params;
  if (!tableTokenSchema.safeParse(token).success) {
    return reply({ answer: CHAT_MESSAGES.invalidTable, needsWaiter: false }, 404);
  }

  if (!chatRateLimiter.take(token)) {
    return reply({ answer: CHAT_MESSAGES.rateLimited, needsWaiter: true }, 429);
  }

  // Atajo: si la cabecera ya anuncia un cuerpo grande, se corta sin leerlo.
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_BODY_BYTES) {
    return reply({ answer: CHAT_MESSAGES.invalid, needsWaiter: false }, 413);
  }

  let text: string | null;
  try {
    text = await readBodyWithLimit(request, MAX_BODY_BYTES);
  } catch {
    return reply({ answer: CHAT_MESSAGES.invalid, needsWaiter: false }, 400);
  }
  if (text === null) {
    return reply({ answer: CHAT_MESSAGES.invalid, needsWaiter: false }, 413);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return reply({ answer: CHAT_MESSAGES.invalid, needsWaiter: false }, 400);
  }
  const parsed = chatRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return reply({ answer: CHAT_MESSAGES.invalid, needsWaiter: false }, 400);
  }

  let state;
  try {
    state = await getTableState(token);
  } catch {
    // getTableState ya registró el código técnico.
    return reply({ answer: CHAT_MESSAGES.fallback, needsWaiter: true }, 503);
  }
  if (!state) {
    return reply({ answer: CHAT_MESSAGES.invalidTable, needsWaiter: false }, 404);
  }

  const { GEMINI_API_KEY, GEMINI_MODEL } = getGeminiEnv();
  if (!GEMINI_API_KEY) {
    return reply({ answer: CHAT_MESSAGES.unavailable, needsWaiter: true, unavailable: true });
  }

  const answer = await askGemini({
    apiKey: GEMINI_API_KEY,
    model: GEMINI_MODEL,
    body: buildGeminiRequest({ products: state.products, history: parsed.data.history, message: parsed.data.message }),
  });
  // La propuesta de pedido se valida contra la carta real; nunca se envía desde acá.
  return reply(resolveOrderProposal(answer, state));
}
