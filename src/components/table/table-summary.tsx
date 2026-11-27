"use client";

import { CheckIcon, ClockIcon, NoteIcon } from "@/components/icons";
import { formatPrice } from "@/lib/money";
import type { OrderStatus } from "@/lib/menu/types";
import { ORDER_STATUS_STYLES, OrderStatusBadge } from "./order-status-badge";
import { ServiceActions, type ServiceActionsProps } from "./service-actions";

type Props = ServiceActionsProps;

const timeFormat = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit" });

/** Cuántos tramos de la barra de progreso (recibido → en preparación → entregado) se pintan. */
const PROGRESS: Record<OrderStatus, number> = { received: 1, preparing: 2, delivered: 3, cancelled: 0 };

export function TableSummary(service: Props) {
  const { session } = service;
  const orders = session?.orders ?? [];
  const total = session?.totalCents ?? 0;
  const billRequested = session?.status === "bill_requested";

  return (
    <section aria-labelledby="table-title" className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface shadow-soft">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-accent/15 to-transparent" />
        <div className="relative p-5 sm:p-6">
          <h2 id="table-title" className="eyebrow">
            Total de la mesa
          </h2>
          <p className="display tabular mt-2 text-5xl font-semibold sm:text-6xl" data-testid="table-total">
            {formatPrice(total)}
          </p>
          {billRequested && (
            <p role="status" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-basil-soft px-3 py-2 text-sm font-semibold text-basil">
              <CheckIcon className="h-4 w-4" />
              Cuenta pedida: el mozo te la acerca enseguida.
            </p>
          )}

          <ServiceActions variant="large" {...service} />
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="display text-2xl font-semibold">Pedidos de la mesa</h2>
        {orders.length === 0 ? (
          <p className="card border-dashed p-6 text-center text-muted shadow-none">
            Todavía no hicieron pedidos. ¡Elegí algo de la carta!
          </p>
        ) : (
          <ol className="relative space-y-4 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-border-strong">
            {orders.map((order, index) => {
              const style = ORDER_STATUS_STYLES[order.status];
              const cancelled = order.status === "cancelled";
              return (
                <li key={order.id} className="relative pl-9">
                  <span
                    aria-hidden="true"
                    className={`absolute top-4 left-0 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-background ${style.dot}`}
                  >
                    <span className="h-2 w-2 rounded-full bg-surface" />
                  </span>
                  <article className={`card p-4 ${cancelled ? "opacity-75 shadow-none" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">
                        Pedido {index + 1}
                        <span className="flex items-center gap-1 text-xs font-normal text-muted">
                          <ClockIcon className="h-3.5 w-3.5" />
                          {timeFormat.format(new Date(order.createdAt))}
                        </span>
                      </p>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    {!cancelled && (
                      <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-1">
                        {[1, 2, 3].map((step) => (
                          <span
                            key={step}
                            className={`h-1 rounded-full transition-colors duration-500 ${
                              step <= PROGRESS[order.status] ? style.bar : "bg-surface-2"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    <ul className="mt-3 space-y-1 text-sm">
                      {order.items.map((item, itemIndex) => (
                        <li key={`${itemIndex}-${item.name}`} className="flex justify-between gap-2">
                          <span>
                            <span className="tabular font-semibold">{item.quantity} ×</span> {item.name}
                          </span>
                          <span className="tabular text-muted">{formatPrice(item.quantity * item.unitPriceCents)}</span>
                        </li>
                      ))}
                    </ul>
                    {order.notes && (
                      <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted italic">
                        <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 not-italic" />“{order.notes}”
                      </p>
                    )}
                    <p
                      className={`tabular mt-3 border-t border-border pt-3 text-right text-lg font-bold ${
                        cancelled ? "text-muted line-through" : ""
                      }`}
                    >
                      {formatPrice(order.totalCents)}
                    </p>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
