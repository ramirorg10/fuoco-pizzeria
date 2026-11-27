"use client";

import { useEffect, useId, useRef, useState } from "react";

import { LogoMark } from "@/components/brand/logo";
import { BellIcon, ChatIcon, CloseIcon, SendIcon } from "@/components/icons";
import { CHAT_MESSAGES, MAX_CHAT_HISTORY, MAX_CHAT_MESSAGE, chatReplySchema, type ChatTurn } from "@/lib/chat/schema";

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  /** Respuesta del asistente que sugiere llamar al mozo, con la pregunta que la originó. */
  waiterQuestion?: string;
};

type Props = {
  token: string;
  waiterCalled: boolean;
  pending: boolean;
  /** Llama al mozo con la consulta como nota (misma acción que el botón de la mesa). */
  onCallWaiter: (note: string) => void;
  /** Hay barra del carrito abajo: el botón flotante sube para no taparla. */
  raised: boolean;
  /** Avisa al contenedor cuando el panel se abre o se cierra (para reubicar los avisos). */
  onOpenChange?: (open: boolean) => void;
};

export const CHAT_SUGGESTIONS = ["¿Qué es apto celíaco?", "¿Qué es vegetariano?", "¿Cuál pica?"] as const;

async function askAssistant(token: string, message: string, history: ChatTurn[]) {
  try {
    const response = await fetch(`/api/mesa/${token}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });
    const parsed = chatReplySchema.safeParse(await response.json());
    if (parsed.success) return parsed.data;
  } catch {
    // Sin conexión o respuesta ilegible: se cae al mensaje amable de abajo.
  }
  return { answer: CHAT_MESSAGES.fallback, needsWaiter: true };
}

/** «Preguntale a Fuoco»: asistente de la carta con salida al mozo cuando no sabe. */
export function TableChat({ token, waiterCalled, pending, onCallWaiter, raised, onOpenChange }: Props) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const titleId = useId();
  const inputId = useId();

  // Foco: al abrir va al campo; al cerrar vuelve al botón que abrió el chat.
  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (wasOpen.current) launcherRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // Siempre a la vista el último mensaje.
  useEffect(() => {
    logRef.current?.scrollTo?.({ top: logRef.current.scrollHeight });
  }, [messages, thinking]);

  const send = async (text: string) => {
    const message = text.trim().slice(0, MAX_CHAT_MESSAGE);
    if (!message || thinking) return;
    const history: ChatTurn[] = messages.slice(-MAX_CHAT_HISTORY).map(({ role, text: turn }) => ({ role, text: turn }));
    setMessages((current) => [...current, { id: nextId.current++, role: "user", text: message }]);
    setDraft("");
    setThinking(true);
    const reply = await askAssistant(token, message, history);
    setThinking(false);
    setMessages((current) => [
      ...current,
      {
        id: nextId.current++,
        role: "assistant",
        text: reply.answer,
        waiterQuestion: reply.needsWaiter ? message : undefined,
      },
    ]);
  };

  if (!open) {
    return (
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen(true)}
        className={`fixed right-4 z-30 flex min-h-12 items-center gap-2 rounded-full border border-border-strong bg-surface px-4 text-sm font-semibold text-foreground shadow-lift transition hover:border-accent/50 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-95 ${
          raised ? "bottom-28" : "bottom-5"
        } mb-[env(safe-area-inset-bottom)]`}
      >
        <ChatIcon className="h-5 w-5 text-accent" />
        Preguntale a Fuoco
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-3xl border border-border bg-surface shadow-lift motion-safe:animate-rise sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[24rem] sm:rounded-3xl"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border p-4">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-8 w-8 shrink-0" decorative />
          <div>
            <h2 id={titleId} className="display text-lg font-semibold">
              Preguntale a Fuoco
            </h2>
            <p className="text-xs text-muted">Respondo sobre la carta. Para lo demás, el mozo.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Cerrar chat"
          className="-m-1 rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-foreground"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </header>

      <div ref={logRef} role="log" aria-live="polite" aria-label="Conversación" className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Preguntame por ingredientes, opciones vegetarianas, sin TACC o qué pica. Si no lo sé, le aviso al mozo.
            </p>
            <ul aria-label="Sugerencias" className="flex flex-wrap gap-2">
              {CHAT_SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full border border-border-strong bg-surface-2 px-3 py-1.5 text-sm font-medium transition hover:border-accent/50 hover:bg-accent-soft"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {messages.map((message) =>
          message.role === "user" ? (
            <p key={message.id} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-accent px-3.5 py-2 text-sm break-words text-accent-contrast">
              <span className="sr-only">Vos: </span>
              {message.text}
            </p>
          ) : (
            <div key={message.id} className="w-fit max-w-[90%] space-y-2 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5 text-sm">
              <p className="break-words">
                <span className="sr-only">Fuoco: </span>
                {message.text}
              </p>
              {message.waiterQuestion && (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={pending || waiterCalled}
                  onClick={() => onCallWaiter(message.waiterQuestion ?? "")}
                >
                  <BellIcon className="h-4 w-4" />
                  {waiterCalled ? "Mozo en camino" : "Llamar al mozo"}
                </button>
              )}
            </div>
          ),
        )}

        {thinking && (
          <p className="w-fit rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2 text-sm text-muted">
            <span className="motion-safe:animate-pulse">Fuoco está escribiendo…</span>
          </p>
        )}
      </div>

      <form
        className="flex items-end gap-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Tu pregunta sobre la carta
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          rows={1}
          maxLength={MAX_CHAT_MESSAGE}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
          placeholder="Ej.: ¿la fugazzeta lleva gluten?"
          className="input max-h-28 min-h-11 flex-1 resize-none py-2.5"
        />
        <button
          type="submit"
          aria-label="Enviar pregunta"
          disabled={thinking || draft.trim() === ""}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-contrast transition hover:bg-accent-hover disabled:opacity-50"
        >
          <SendIcon className="h-5 w-5" />
        </button>
      </form>
    </section>
  );
}
