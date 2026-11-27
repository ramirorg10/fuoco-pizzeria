// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST, maxDuration, runtime } from "@/app/api/mesa/[token]/chat/route";
import { GEMINI_TIMEOUT_MS } from "@/lib/chat/gemini";
import { CHAT_MESSAGES } from "@/lib/chat/schema";
import type { TableState } from "@/lib/menu/types";
import { getTableState } from "@/lib/table/queries";

// `server-only` lanza fuera de un bundle de servidor; en los tests no hay bundler.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/table/queries", () => ({ getTableState: vi.fn() }));

const STATE: TableState = {
  table: { number: 3 },
  products: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Fugazzeta",
      description: "Rellena de muzzarella con cebolla.",
      category: "pizza",
      priceCents: 1550000,
      available: true,
      dietary: ["vegetariano"],
      allergens: ["gluten", "lactosa"],
    },
  ],
  session: null,
};

const KEY = "clave-de-prueba-no-real";
let tokenSeed = 0;
/** Cada test usa su propia mesa: el límite de peticiones es por token y vive en memoria. */
const nextToken = () => (++tokenSeed).toString(16).padStart(32, "a");

function call(token: string, body: unknown) {
  const request = new Request(`http://localhost/api/mesa/${token}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ token }) });
}

const geminiOk = (answer: string, needsWaiter: boolean) =>
  Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ answer, needsWaiter }) }] } }] });

beforeEach(() => {
  vi.mocked(getTableState).mockResolvedValue(STATE);
  vi.stubEnv("GEMINI_API_KEY", KEY);
  vi.stubEnv("GEMINI_MODEL", "");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("POST /api/mesa/[token]/chat", () => {
  it("responde con la carta: manda las etiquetas (sin stock) a Gemini y devuelve su respuesta", async () => {
    const fetchMock = vi.fn(async () => geminiOk("La Fugazzeta es vegetariana.", false));
    vi.stubGlobal("fetch", fetchMock);
    const token = nextToken();

    const response = await call(token, { message: "¿Qué es vegetariano?", history: [] });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ answer: "La Fugazzeta es vegetariana.", needsWaiter: false });

    expect(getTableState).toHaveBeenCalledWith(token);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/models/gemini-3.5-flash-lite:generateContent");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe(KEY);
    const sent = String(init.body);
    expect(sent).toContain("Vegetariano");
    expect(sent).toContain("¿Qué es vegetariano?");
    expect(sent).not.toMatch(/"stock"/);
  });

  it("si Gemini falla, responde amable con needsWaiter y sin filtrar detalles ni la clave", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: { message: `API key ${KEY} not valid` } }, { status: 400 })));
    const response = await call(nextToken(), { message: "¿Qué pica?" });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ answer: CHAT_MESSAGES.fallback, needsWaiter: true });
    expect(JSON.stringify(body)).not.toContain(KEY);
  });

  it("espera a Gemini hasta 25 s; si no contesta, corta y ofrece el mozo", async () => {
    vi.useFakeTimers();
    let aborted = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => {
              aborted = true;
              reject(new DOMException("aborted", "AbortError"));
            });
          }),
      ),
    );
    const pending = call(nextToken(), { message: "¿Qué es apto celíaco?" });
    await vi.advanceTimersByTimeAsync(GEMINI_TIMEOUT_MS - 1);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const response = await pending;
    expect(aborted).toBe(true);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.fallback, needsWaiter: true });
  });

  it("el tiempo máximo de la función alcanza para el timeout de Gemini", () => {
    expect(GEMINI_TIMEOUT_MS).toBe(25_000);
    expect(maxDuration).toBe(30);
    expect(maxDuration * 1000).toBeGreaterThan(GEMINI_TIMEOUT_MS);
    expect(runtime).toBe("nodejs");
  });

  it("sin GEMINI_API_KEY no llama a nadie: asistente no disponible y botón del mozo", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await call(nextToken(), { message: "¿Qué pica?" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.unavailable, needsWaiter: true, unavailable: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("limita a 10 preguntas por minuto por mesa", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => geminiOk("Ok.", false)));
    const token = nextToken();
    for (let i = 0; i < 10; i += 1) {
      expect((await call(token, { message: `Pregunta ${i}` })).status).toBe(200);
    }
    const limited = await call(token, { message: "Una más" });
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ answer: CHAT_MESSAGES.rateLimited, needsWaiter: true });
    // Otra mesa no se ve afectada.
    expect((await call(nextToken(), { message: "Hola" })).status).toBe(200);
  });

  it.each(["abc", "F0CC0DE1A0E14B6F9A2C3D4E5F6A7B8C", "../../panel"])("rechaza un token con formato inválido (%j)", async (token) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await call(token, { message: "Hola" });
    expect(response.status).toBe(404);
    expect(getTableState).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rechaza una mesa inexistente o deshabilitada", async () => {
    vi.mocked(getTableState).mockResolvedValue(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await call(nextToken(), { message: "Hola" });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.invalidTable, needsWaiter: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON inválido", "{no es json"],
    ["mensaje vacío", { message: "  " }],
    ["mensaje largo", { message: "x".repeat(501) }],
    ["historial largo", { message: "Hola", history: Array.from({ length: 11 }, () => ({ role: "user", text: "a" })) }],
  ])("devuelve 400 con %s", async (_case, body) => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await call(nextToken(), body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.invalid, needsWaiter: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("corta con 413 un cuerpo grande enviado como stream sin Content-Length", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const chunk = new TextEncoder().encode(`{"message":"${"x".repeat(8 * 1024)}`);
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        // Un emisor que no termina nunca: si el handler no cortara, el test colgaría.
        pulled += 1;
        controller.enqueue(chunk);
      },
    });
    const token = nextToken();
    const request = new Request(`http://localhost/api/mesa/${token}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
    expect(request.headers.get("content-length")).toBeNull();

    const response = await POST(request, { params: Promise.resolve({ token }) });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.invalid, needsWaiter: false });
    expect(pulled).toBeLessThan(10);
    expect(getTableState).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("corta con 413 si Content-Length ya anuncia un cuerpo grande", async () => {
    const token = nextToken();
    const request = new Request(`http://localhost/api/mesa/${token}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": String(64 * 1024) },
      body: JSON.stringify({ message: "Hola" }),
    });
    expect((await POST(request, { params: Promise.resolve({ token }) })).status).toBe(413);
  });

  it("si la base de datos falla, no rompe: ofrece el mozo", async () => {
    vi.mocked(getTableState).mockRejectedValue(new Error("No se pudo cargar la mesa"));
    const response = await call(nextToken(), { message: "Hola" });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ answer: CHAT_MESSAGES.fallback, needsWaiter: true });
  });
});
