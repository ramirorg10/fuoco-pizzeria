"use client";

import { useCallback, useMemo, useReducer, useState, useTransition } from "react";

import type { TableActionResult } from "@/app/mesa/[token]/actions";
import { formatPrice } from "@/lib/money";
import { CATEGORY_LABELS, tableStateSchema, type ProductCategory, type TableState } from "@/lib/menu/types";
import { useLiveUpdates } from "@/lib/realtime/use-live-updates";
import { cartCount, cartLines, cartReducer, cartToPayload, cartTotal } from "@/lib/table/cart";
import { CartPanel } from "./cart-panel";
import { ProductCard } from "./product-card";
import { TableSummary } from "./table-summary";

export type TableActions = {
  placeOrder: (input: { token: string; items: { productId: string; quantity: number }[]; notes?: string }) => Promise<TableActionResult>;
  callWaiter: (token: string) => Promise<TableActionResult>;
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

  if (!state) {
    return (
      <section role="alert" className="mx-auto max-w-md space-y-3 py-16 text-center">
        <p className="text-5xl" aria-hidden="true">🔒</p>
        <h1 className="font-serif text-2xl font-semibold">Este QR ya no es válido</h1>
        <p className="text-muted">Pedile al mozo que te acerque el código actualizado de tu mesa.</p>
      </section>
    );
  }

  const visibleProducts = tab === "mesa" ? [] : products.filter((p) => p.category === tab);
  const tabs: { id: Tab; label: string }[] = [
    { id: "pizza", label: CATEGORY_LABELS.pizza },
    { id: "bebida", label: CATEGORY_LABELS.bebida },
    { id: "mesa", label: `Mi mesa · ${formatPrice(state.session?.totalCents ?? 0)}` },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-28">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium tracking-wide text-accent uppercase">Bienvenidos a Fuoco</p>
          <h1 className="font-serif text-3xl font-semibold">Mesa {state.table.number}</h1>
        </div>
        <div className="flex flex-col items-end gap-1 text-sm">
          {state.session?.waiterCalled && <span className="rounded-full bg-accent-soft px-3 py-1 font-medium">🙋 Mozo en camino</span>}
          {billRequested && <span className="rounded-full bg-accent-soft px-3 py-1 font-medium">🧾 Cuenta pedida</span>}
        </div>
      </header>

      <div aria-live="polite" className="min-h-0">
        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
              notice.kind === "error" ? "border-danger/40 bg-surface text-danger" : "border-success/40 bg-surface text-success"
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" className="font-semibold" onClick={() => setNotice(null)} aria-label="Cerrar aviso">
              ✕
            </button>
          </p>
        )}
      </div>

      <nav aria-label="Secciones" className="sticky top-0 z-10 -mx-4 bg-background/95 px-4 py-2 backdrop-blur">
        <div role="tablist" className="flex gap-2 overflow-x-auto">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                tab === item.id ? "bg-accent text-accent-contrast" : "border border-border bg-surface hover:bg-accent-soft"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {tab === "mesa" ? (
        <TableSummary
          session={state.session}
          pending={pending}
          onCallWaiter={() => run(() => actions.callWaiter(token))}
          onRequestBill={() => run(() => actions.requestBill(token))}
        />
      ) : (
        <>
          {billRequested && (
            <p className="card p-4 text-sm">
              Ya pediste la cuenta, así que la carta queda solo para mirar. Si necesitás algo más, llamá al mozo.
            </p>
          )}
          <ul className="space-y-3" aria-label={CATEGORY_LABELS[tab]}>
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={cart[product.id] ?? 0}
                canOrder={!billRequested}
                onAdd={() => dispatch({ type: "add", productId: product.id })}
                onRemove={() => dispatch({ type: "remove", productId: product.id })}
              />
            ))}
          </ul>
          {visibleProducts.length === 0 && <p className="card p-4 text-muted">No hay productos en esta sección.</p>}

          {!billRequested && (
            <div id="carrito">
              <CartPanel
                lines={lines}
                totalCents={cartTotal(lines)}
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

      {itemsInCart > 0 && tab !== "mesa" && !billRequested && (
        <a
          href="#carrito"
          className="btn-primary fixed inset-x-4 bottom-4 z-20 mx-auto max-w-2xl justify-between rounded-full px-6 py-4 text-base shadow-lg"
        >
          <span>
            Ver pedido ({itemsInCart} {itemsInCart === 1 ? "producto" : "productos"})
          </span>
          <span className="tabular-nums">{formatPrice(cartTotal(lines))}</span>
        </a>
      )}
    </div>
  );
}
