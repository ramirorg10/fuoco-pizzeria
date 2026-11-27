"use client";

import { useCallback, useEffect, useMemo, useReducer, useState, useTransition } from "react";

import type { TableActionResult } from "@/app/mesa/[token]/actions";
import { formatPrice } from "@/lib/money";
import { CATEGORY_LABELS, tableStateSchema, type ProductCategory, type TableState } from "@/lib/menu/types";
import { useLiveUpdates } from "@/lib/realtime/use-live-updates";
import { cartCount, cartLines, cartReducer, cartToPayload, cartTotal } from "@/lib/table/cart";
import { isBillConfirmationActive, tableSessionKey } from "@/lib/table/session-key";
import { LogoMark } from "@/components/brand/logo";
import { AlertIcon, BellIcon, CheckIcon, CloseIcon, DrinkIcon, PizzaIcon, ReceiptIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { CartPanel } from "./cart-panel";
import { InvalidTable } from "./invalid-table";
import { ProductCard } from "./product-card";
import { ServiceActions, type ServiceActionsProps } from "./service-actions";
import { TableChat, type ChatOrderItems } from "./table-chat";
import { TableSummary } from "./table-summary";

export type TableActions = {
  placeOrder: (input: { token: string; items: { productId: string; quantity: number }[]; notes?: string }) => Promise<TableActionResult>;
  callWaiter: (token: string, note?: string) => Promise<TableActionResult>;
  requestBill: (token: string) => Promise<TableActionResult>;
};

type Tab = ProductCategory | "mesa";
type Notice = { kind: "ok" | "error"; text: string } | null;

type Props = {
  token: string;
  initialState: TableState;
  actions: TableActions;
};

async function fetchTableState(token: string): Promise<TableState | null | "error"> {
  try {
    const response = await fetch(`/api/mesa/${token}`, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) return "error";
    const parsed = tableStateSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : "error";
  } catch {
    return "error";
  }
}

export function TableApp({ token, initialState, actions }: Props) {
  const [state, setState] = useState<TableState | null>(initialState);
  const [cart, dispatch] = useReducer(cartReducer, {});
  const [tab, setTab] = useState<Tab>("pizza");
  const [notice, setNotice] = useState<Notice>(null);
  const [chatOpen, setChatOpen] = useState(false);
  // Clave de la cuenta en la que se abrió la confirmación de «Pedir la cuenta» (null = cerrada).
  // Se deriva en cada render: si el mozo cobra o empieza otra cuenta, la confirmación caduca sola.
  const [billConfirmationFor, setBillConfirmationFor] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Aplica un estado nuevo y saca del carrito lo que se haya agotado mientras tanto. */
  const applyState = useCallback(
    (next: TableState | null) => {
      setState(next);
      if (!next) return;
      const available = new Set(next.products.filter((p) => p.available).map((p) => p.id));
      const removed = Object.keys(cart).filter((id) => !available.has(id));
      if (removed.length > 0) {
        const names = removed
          .map((id) => next.products.find((p) => p.id === id)?.name ?? state?.products.find((p) => p.id === id)?.name)
          .filter(Boolean);
        dispatch({ type: "prune", availableIds: available });
        setNotice({ kind: "error", text: `Se agotó ${names.join(", ") || "un producto"} y lo sacamos de tu pedido.` });
      }
    },
    [cart, state],
  );

  const refresh = useCallback(async () => {
    const next = await fetchTableState(token);
    if (next !== "error") applyState(next);
  }, [token, applyState]);

  useLiveUpdates([`table:${token}`, "menu"], refresh);

  const products = useMemo(() => state?.products ?? [], [state]);
  const lines = useMemo(() => cartLines(cart, products), [cart, products]);
  const itemsInCart = cartCount(cart);
  const billRequested = state?.session?.status === "bill_requested";

  // Los avisos de éxito se van solos; los errores quedan hasta que la persona los cierra.
  useEffect(() => {
    if (notice?.kind !== "ok") return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const run = (action: () => Promise<TableActionResult>, onSuccess?: () => void) => {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.state) applyState(result.state);
        else if (result.invalidTable) setState(null);
        setNotice({ kind: result.ok ? "ok" : "error", text: result.message });
        if (result.ok) onSuccess?.();
      } catch {
        setNotice({ kind: "error", text: "Se cortó la conexión. Revisá tu internet y probá de nuevo." });
      }
    });
  };

  /**
   * Pedido confirmado desde el chat: la misma Server Action (y validaciones) que el carrito.
   * El resultado lo muestra el chat; acá solo se refresca la mesa como en el pedido normal.
   */
  const confirmChatOrder = (items: ChatOrderItems) =>
    new Promise<TableActionResult>((resolve) => {
      startTransition(async () => {
        try {
          const result = await actions.placeOrder({ token, items });
          if (result.state) applyState(result.state);
          else if (result.invalidTable) setState(null);
          resolve(result);
        } catch {
          resolve({ ok: false, message: "", state: null });
        }
      });
    });

  /**
   * Suma las líneas del chat al carrito existente (con los mismos topes del carrito). Usa `add`
   * con cantidad: el reducer suma sobre el estado más reciente, así dos tarjetas seguidas no se pisan.
   */
  const addChatOrderToCart = (items: ChatOrderItems) => {
    for (const item of items) dispatch({ type: "add", productId: item.productId, quantity: item.quantity });
  };

  if (!state) {
    return (
      <InvalidTable
        title="Este QR ya no es válido"
        text="Pedile al mozo que te acerque el código actualizado de tu mesa."
      />
    );
  }

  const visibleProducts = tab === "mesa" ? [] : products.filter((p) => p.category === tab);
  const totalCents = cartTotal(lines);
  const tabs: { id: Tab; label: string; Icon: typeof PizzaIcon; detail?: string }[] = [
    { id: "pizza", label: CATEGORY_LABELS.pizza, Icon: PizzaIcon },
    { id: "bebida", label: CATEGORY_LABELS.bebida, Icon: DrinkIcon },
    { id: "mesa", label: "Mi mesa", Icon: ReceiptIcon, detail: formatPrice(state.session?.totalCents ?? 0) },
  ];
  const showCartBar = itemsInCart > 0 && tab !== "mesa" && !billRequested;
  // Un solo origen de verdad para la barra rápida de la carta y los botones grandes de «Mi mesa».
  const service: ServiceActionsProps = {
    session: state.session,
    pending,
    confirmingBill: isBillConfirmationActive(billConfirmationFor, state.session),
    onConfirmingBillChange: (confirming) => setBillConfirmationFor(confirming ? tableSessionKey(state.session) : null),
    onCallWaiter: () => run(() => actions.callWaiter(token)),
    onRequestBill: () => run(() => actions.requestBill(token)),
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <header className="glass sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)]">
        <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark className="h-9 w-9 shrink-0" decorative />
              <div className="min-w-0">
                <p className="text-[11px] leading-none font-semibold tracking-[0.14em] text-muted uppercase">Fuoco</p>
                <h1 className="display text-2xl font-semibold">Mesa {state.table.number}</h1>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <TableStatusChip
                waiterCalled={Boolean(state.session?.waiterCalled)}
                billRequested={billRequested}
                open={Boolean(state.session)}
              />
              <ThemeToggle className="h-9 w-9" />
            </div>
          </div>

          <nav aria-label="Secciones" className="mt-3">
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 ring-1 ring-border">
              {tabs.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(item.id)}
                    className={`flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-sm font-semibold transition duration-200 motion-safe:active:scale-[0.97] ${
                      active ? "bg-surface text-foreground shadow-soft ring-1 ring-border" : "text-muted hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <item.Icon className={`h-4 w-4 shrink-0 ${active ? "text-accent" : ""}`} />
                      {item.label}
                    </span>
                    {item.detail && (
                      <span className="tabular truncate text-[11px] leading-tight font-medium text-muted"> {item.detail}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {tab !== "mesa" && (
            <div className="mt-2">
              <ServiceActions variant="compact" {...service} />
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 pt-5 pb-48">
        {tab === "mesa" ? (
          <TableSummary {...service} />
        ) : (
          <>
            {billRequested && (
              <p className="flex items-start gap-3 rounded-2xl border border-basil/30 bg-basil-soft p-4 text-sm text-basil">
                <ReceiptIcon className="mt-0.5 h-5 w-5 shrink-0" />
                <span>Ya pediste la cuenta, así que la carta queda solo para mirar. Si necesitás algo más, llamá al mozo.</span>
              </p>
            )}
            <ul className={tab === "pizza" ? "grid gap-4 sm:grid-cols-2" : "space-y-3"} aria-label={CATEGORY_LABELS[tab]}>
              {visibleProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={cart[product.id] ?? 0}
                  canOrder={!billRequested}
                  eager={index < 2}
                  onAdd={() => dispatch({ type: "add", productId: product.id })}
                  onRemove={() => dispatch({ type: "remove", productId: product.id })}
                />
              ))}
            </ul>
            {visibleProducts.length === 0 && (
              <p className="card border-dashed p-6 text-center text-muted shadow-none">No hay productos en esta sección.</p>
            )}

            {!billRequested && (
              <div id="carrito" className="scroll-mt-56">
                <CartPanel
                  lines={lines}
                  totalCents={totalCents}
                  pending={pending}
                  onAdd={(productId) => dispatch({ type: "add", productId })}
                  onRemove={(productId) => dispatch({ type: "remove", productId })}
                  onSubmit={(notes) =>
                    run(
                      () => actions.placeOrder({ token, items: cartToPayload(cart), notes: notes.trim() || undefined }),
                      () => {
                        dispatch({ type: "clear" });
                        setTab("mesa");
                      },
                    )
                  }
                />
              </div>
            )}
          </>
        )}
      </div>

      <TableChat
        token={token}
        waiterCalled={Boolean(state.session?.waiterCalled)}
        pending={pending}
        raised={showCartBar}
        onCallWaiter={(note) => run(() => actions.callWaiter(token, note.slice(0, 300)))}
        onOpenChange={setChatOpen}
        canOrder={!billRequested}
        onConfirmOrder={confirmChatOrder}
        onAddToCart={addChatOrderToCart}
      />

      {/* Avisos (toasts), encima de la barra del carrito, del botón y del panel del chat (con el chat
          abierto van arriba de la pantalla para no tapar la conversación). La región `status` está siempre montada
          para que los lectores de pantalla anuncien cada cambio de texto; los errores van en un
          `alert`, que se anuncia al aparecer. */}
      <div
        className={`pointer-events-none fixed inset-x-0 z-[60] px-4 ${
          chatOpen ? "top-4 mt-[env(safe-area-inset-top)]" : `${showCartBar ? "bottom-44" : "bottom-20"} mb-[env(safe-area-inset-bottom)]`
        }`}
      >
        <div role="status">{notice?.kind === "ok" && <Toast notice={notice} onClose={() => setNotice(null)} />}</div>
        {notice?.kind === "error" && (
          <div role="alert">
            <Toast notice={notice} onClose={() => setNotice(null)} />
          </div>
        )}
      </div>

      {showCartBar && (
        <div className="glass fixed inset-x-0 bottom-0 z-30 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <a
            href="#carrito"
            aria-label={`Ver pedido · ${itemsInCart} ${itemsInCart === 1 ? "producto" : "productos"} · ${formatPrice(totalCents)}`}
            className="bg-brand mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-3 rounded-2xl px-4 text-base font-semibold text-white shadow-glow transition duration-150 hover:brightness-105 motion-safe:active:scale-[0.98]"
          >
            <span className="flex items-center gap-3">
              <span className="tabular flex h-8 min-w-8 items-center justify-center rounded-full bg-white/25 px-2 text-sm">
                <span key={itemsInCart} className="inline-block motion-safe:animate-pop">
                  {itemsInCart}
                </span>
              </span>
              <span className="flex flex-col leading-tight">
                Ver pedido
                <span className="text-xs font-medium text-white">
                  {itemsInCart} {itemsInCart === 1 ? "producto" : "productos"}
                </span>
              </span>
            </span>
            <span className="tabular text-lg">{formatPrice(totalCents)}</span>
          </a>
        </div>
      )}
    </div>
  );
}

function Toast({ notice, onClose }: { notice: NonNullable<Notice>; onClose: () => void }) {
  const isError = notice.kind === "error";
  return (
    <p
      className={`pointer-events-auto mx-auto flex max-w-md items-start gap-3 rounded-2xl border bg-surface/95 px-4 py-3 text-sm font-medium shadow-lift backdrop-blur-xl motion-safe:animate-rise ${
        isError ? "border-danger/40 text-danger" : "border-basil/40 text-basil"
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${isError ? "bg-danger-soft" : "bg-basil-soft"}`}
      >
        {isError ? <AlertIcon className="h-3.5 w-3.5" /> : <CheckIcon className="h-3.5 w-3.5" />}
      </span>
      <span className="flex-1 pt-0.5 text-foreground">{notice.text}</span>
      <button
        type="button"
        className="-m-1 rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-foreground"
        onClick={onClose}
        aria-label="Cerrar aviso"
      >
        <CloseIcon className="h-4 w-4" />
      </button>
    </p>
  );
}

function TableStatusChip({ waiterCalled, billRequested, open }: { waiterCalled: boolean; billRequested: boolean; open: boolean }) {
  if (billRequested) {
    return (
      <span className="chip shrink-0 bg-basil-soft py-1 text-basil">
        <ReceiptIcon className="h-3.5 w-3.5" />
        Cuenta pedida
      </span>
    );
  }
  if (waiterCalled) {
    return (
      <span className="chip shrink-0 bg-amber-soft py-1 text-amber">
        <BellIcon className="h-3.5 w-3.5 motion-safe:animate-pulse" />
        Mozo en camino
      </span>
    );
  }
  return (
    <span className="chip shrink-0 bg-surface-2 py-1 text-muted ring-1 ring-border">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${open ? "bg-basil" : "bg-border-strong"}`} />
      {open ? "Mesa abierta" : "Bienvenidos"}
    </span>
  );
}
