"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { TableActionResult } from "@/app/mesa/[token]/actions";
import { LogoMark } from "@/components/brand/logo";
import { BellIcon, ChatIcon, CheckIcon, CloseIcon, PlusIcon, SendIcon } from "@/components/icons";
import {
  CHAT_MESSAGES,
  MAX_CHAT_HISTORY,
  MAX_CHAT_MESSAGE,
  chatOrderErrorMessage,
  chatReplySchema,
  type ChatOrder,
  type ChatTurn,
} from "@/lib/chat/schema";
import { formatPrice } from "@/lib/money";

/** Estado de la tarjeta de un pedido propuesto: se envía o se pasa al carrito una sola vez. */
type OrderStatus = "idle" | "sending" | "sent" | "added";

type Message = {
  id: number;
  role: "user" | "assistant";
  text: string;
  /** Respuesta del asistente que sugiere llamar al mozo, con la pregunta que la originó. */
  waiterQuestion?: string;
  /** Pedido propuesto por el asistente, ya validado por el servidor contra la carta. */
  order?: ChatOrder;
  orderStatus?: OrderStatus;
};

export type ChatOrderItems = { productId: string; quantity: number }[];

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
  /** La mesa todavía acepta pedidos (no pidió la cuenta). */
  canOrder: boolean;
  /** Envía el pedido con la misma Server Action que el carrito. */
  onConfirmOrder: (items: ChatOrderItems) => Promise<TableActionResult>;
  /** Pasa las líneas al carrito para editarlas antes de enviar. */
  onAddToCart: (items: ChatOrderItems) => void;
};

export const CHAT_TITLE = "Pregúntele a Fuoco";
export const CHAT_SUGGESTIONS = ["¿Qué es apto celíaco?", "¿Qué es vegetariano?", "¿Cuál pica?"] as const;
/** Textos fijos de la interfaz del chat (trato de usted). */
export const CHAT_UI_TEXT = {
  subtitle: "Le respondo sobre la carta y le armo el pedido. Para lo demás, está el mozo.",
  intro:
    "Pregúnteme por ingredientes, opciones vegetarianas, sin TACC o qué pica. También puede pedirme, por ejemplo, «dos muzzarellas y una cerveza», y se lo dejo listo para confirmar.",
  inputLabel: "Su pregunta o pedido",
  placeholder: "Ej.: ¿La fugazzeta lleva gluten?",
  you: "Usted: ",
  confirm: "Confirmar pedido",
  sending: "Enviando…",
  sent: "Pedido enviado",
  addToCart: "Agregar al carrito",
  added: "Agregado al carrito",
  orderClosed: "Su mesa ya pidió la cuenta: este pedido no se puede enviar.",
} as const;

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

const toItems = (order: ChatOrder): ChatOrderItems =>
  order.items.map(({ productId, quantity }) => ({ productId, quantity }));

/** «Pregúntele a Fuoco»: asistente de la carta que arma pedidos para confirmar y deriva al mozo. */
export function TableChat({
  token,
  waiterCalled,
  pending,
  onCallWaiter,
  raised,
  onOpenChange,
  canOrder,
  onConfirmOrder,
  onAddToCart,
}: Props) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [thinking, setThinking] = useState(false);
  const nextId = useRef(1);
  // Pedidos en curso o ya resueltos: evita un doble envío aunque se toque dos veces muy rápido.
  const lockedOrders = useRef(new Set<number>());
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

  const say = (text: string) =>
    setMessages((current) => [...current, { id: nextId.current++, role: "assistant", text }]);

  const setOrderStatus = (id: number, orderStatus: OrderStatus) =>
    setMessages((current) => current.map((message) => (message.id === id ? { ...message, orderStatus } : message)));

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
        order: "order" in reply ? reply.order : undefined,
        orderStatus: "order" in reply && reply.order ? "idle" : undefined,
      },
    ]);
  };

  const confirmOrder = async (message: Message) => {
    if (!message.order || lockedOrders.current.has(message.id)) return;
    lockedOrders.current.add(message.id);
    setOrderStatus(message.id, "sending");
    let result: TableActionResult | null = null;
    try {
      result = await onConfirmOrder(toItems(message.order));
    } catch {
      result = null;
    }
    if (result?.ok) {
      setOrderStatus(message.id, "sent");
      say(CHAT_MESSAGES.orderSent);
      return;
    }
    // Falló: la tarjeta vuelve a estar disponible para reintentar (el servidor vuelve a validar todo).
    lockedOrders.current.delete(message.id);
    setOrderStatus(message.id, "idle");
    say(result ? chatOrderErrorMessage(result.error, result.productName) : CHAT_MESSAGES.orderFailed);
  };

  const addToCart = (message: Message) => {
    if (!message.order || lockedOrders.current.has(message.id)) return;
    lockedOrders.current.add(message.id);
    onAddToCart(toItems(message.order));
    setOrderStatus(message.id, "added");
    say(CHAT_MESSAGES.orderAdded);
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
        {CHAT_TITLE}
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
              {CHAT_TITLE}
            </h2>
            <p className="text-xs text-muted">{CHAT_UI_TEXT.subtitle}</p>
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
            <p className="text-sm text-muted">{CHAT_UI_TEXT.intro}</p>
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
              <span className="sr-only">{CHAT_UI_TEXT.you}</span>
              {message.text}
            </p>
          ) : (
            <div key={message.id} className="w-fit max-w-[90%] space-y-2 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5 text-sm">
              <p className="break-words">
                <span className="sr-only">Fuoco: </span>
                {message.text}
              </p>
              {message.order && (
                <OrderCard
                  order={message.order}
                  status={message.orderStatus ?? "idle"}
                  canOrder={canOrder}
                  pending={pending}
                  onConfirm={() => void confirmOrder(message)}
                  onAddToCart={() => addToCart(message)}
                />
              )}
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
          {CHAT_UI_TEXT.inputLabel}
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
          placeholder={CHAT_UI_TEXT.placeholder}
          className="input max-h-28 min-h-11 flex-1 resize-none py-2.5"
        />
        <button
          type="submit"
          aria-label="Enviar mensaje"
          disabled={thinking || draft.trim() === ""}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-contrast transition hover:bg-accent-hover disabled:opacity-50"
        >
          <SendIcon className="h-5 w-5" />
        </button>
      </form>
    </section>
  );
}

function OrderCard({
  order,
  status,
  canOrder,
  pending,
  onConfirm,
  onAddToCart,
}: {
  order: ChatOrder;
  status: OrderStatus;
  canOrder: boolean;
  pending: boolean;
  onConfirm: () => void;
  onAddToCart: () => void;
}) {
  const total = order.items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
  const done = status === "sent" || status === "added";
  const disabled = !canOrder || pending || status !== "idle";
  return (
    <section aria-label="Pedido propuesto" className="rounded-xl border border-border bg-surface p-3">
      <ul className="space-y-1">
        {order.items.map((item) => (
          <li key={item.productId} className="flex justify-between gap-3">
            <span>
              <span className="tabular font-semibold">{item.quantity} ×</span> {item.name}
            </span>
            <span className="tabular text-muted">{formatPrice(item.unitPriceCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
        <span>Total</span>
        <span className="tabular">{formatPrice(total)}</span>
      </p>

      {done ? (
        <p className="mt-2 flex items-center gap-1.5 font-semibold text-basil">
          <CheckIcon className="h-4 w-4" />
          {status === "sent" ? CHAT_UI_TEXT.sent : CHAT_UI_TEXT.added}
        </p>
      ) : !canOrder ? (
        <p className="mt-2 text-xs text-muted">{CHAT_UI_TEXT.orderClosed}</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-primary btn-sm" disabled={disabled} onClick={onConfirm}>
            <CheckIcon className="h-4 w-4" />
            {status === "sending" ? CHAT_UI_TEXT.sending : CHAT_UI_TEXT.confirm}
          </button>
          <button type="button" className="btn-secondary btn-sm" disabled={disabled} onClick={onAddToCart}>
            <PlusIcon className="h-4 w-4" />
            {CHAT_UI_TEXT.addToCart}
          </button>
        </div>
      )}
    </section>
  );
}
