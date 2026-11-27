"use client";

import { useState } from "react";

import { formatPrice } from "@/lib/money";
import type { TableState } from "@/lib/menu/types";
import { OrderStatusBadge } from "./order-status-badge";

type Props = {
  session: TableState["session"];
  pending: boolean;
  onCallWaiter: () => void;
  onRequestBill: () => void;
};

const timeFormat = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" });

export function TableSummary({ session, pending, onCallWaiter, onRequestBill }: Props) {
  const [confirmingBill, setConfirmingBill] = useState(false);
  const orders = session?.orders ?? [];
  const total = session?.totalCents ?? 0;
  const billRequested = session?.status === "bill_requested";

  return (
    <section aria-labelledby="table-title" className="space-y-4">
      <div className="card p-5">
        <h2 id="table-title" className="text-sm font-medium tracking-wide text-muted uppercase">
          Total de la mesa
        </h2>
        <p className="mt-1 font-serif text-4xl font-semibold tabular-nums" data-testid="table-total">
          {formatPrice(total)}
        </p>
        {billRequested && (
          <p role="status" className="mt-2 font-medium text-success">
            Cuenta pedida: el mozo te la acerca enseguida.
          </p>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className="btn-secondary py-3"
            onClick={onCallWaiter}
            disabled={pending || session?.waiterCalled}
          >
            {session?.waiterCalled ? "🙋 Mozo en camino" : "🙋 Llamar al mozo"}
          </button>

          {!billRequested && !confirmingBill && (
            <button
              type="button"
              className="btn-primary py-3"
              onClick={() => setConfirmingBill(true)}
              disabled={pending || total === 0}
              title={total === 0 ? "Todavía no hay consumos" : undefined}
            >
              🧾 Pedir la cuenta
            </button>
          )}
        </div>

        {confirmingBill && !billRequested && (
          <div role="group" aria-label="Confirmar pedido de cuenta" className="mt-3 rounded-lg bg-accent-soft p-3">
            <p className="mb-3 text-sm">
              ¿Pedimos la cuenta por <strong>{formatPrice(total)}</strong>? Después no vas a poder sumar pedidos.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn-primary"
                disabled={pending}
                onClick={() => {
                  setConfirmingBill(false);
                  onRequestBill();
                }}
              >
                Sí, pedir la cuenta
              </button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmingBill(false)}>
                Todavía no
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="font-serif text-xl font-semibold">Pedidos de la mesa</h2>
        {orders.length === 0 ? (
          <p className="card p-4 text-muted">Todavía no hicieron pedidos. ¡Elegí algo de la carta!</p>
        ) : (
          <ol className="space-y-3">
            {orders.map((order, index) => (
              <li key={order.id} className="card p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="font-semibold">
                    Pedido {index + 1}{" "}
                    <span className="font-normal text-muted">· {timeFormat.format(new Date(order.createdAt))}</span>
                  </p>
                  <OrderStatusBadge status={order.status} />
                </div>
                <ul className="text-sm">
                  {order.items.map((item, itemIndex) => (
                    <li key={`${itemIndex}-${item.name}`} className="flex justify-between gap-2">
                      <span>
                        {item.quantity} × {item.name}
                      </span>
                      <span className="tabular-nums text-muted">{formatPrice(item.quantity * item.unitPriceCents)}</span>
                    </li>
                  ))}
                </ul>
                {order.notes && <p className="mt-2 text-sm text-muted italic">“{order.notes}”</p>}
                <p className={`mt-2 text-right font-semibold tabular-nums ${order.status === "cancelled" ? "line-through text-muted" : ""}`}>
                  {formatPrice(order.totalCents)}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
