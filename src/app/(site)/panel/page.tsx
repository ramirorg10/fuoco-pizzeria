import type { Metadata } from "next";

import { ActionButton } from "@/components/panel/action-button";
import { OrderStatusBadge } from "@/components/table/order-status-badge";
import { formatPrice } from "@/lib/money";
import { TABLE_STATUS_LABELS, minutesAgo, type FloorTable, type TableStatus } from "@/lib/staff/floor";
import { getFloor } from "@/lib/staff/queries";
import { requireStaff } from "@/lib/staff/session";
import { attendCall, closeSession, setOrderStatus } from "./actions";

export const metadata: Metadata = { title: "Salón en vivo" };

const STATUS_STYLES: Record<TableStatus, string> = {
  free: "border-border",
  occupied: "border-sky-400 dark:border-sky-600",
  waiter: "border-amber-400 ring-2 ring-amber-300 dark:border-amber-500 dark:ring-amber-700",
  bill: "border-accent ring-2 ring-accent/40",
};

const STATUS_DOT: Record<TableStatus, string> = {
  free: "bg-stone-300",
  occupied: "bg-sky-500",
  waiter: "bg-amber-500",
  bill: "bg-accent",
};

export default async function FloorPage({ searchParams }: PageProps<"/panel">) {
  await requireStaff();
  const [floor, params] = await Promise.all([getFloor(), searchParams]);
  const now = new Date();

  return (
    <div className="space-y-8">
      {params.aviso === "solo-admin" && (
        <p role="alert" className="rounded-lg border border-danger/40 px-4 py-3 text-sm text-danger">
          Esa sección es solo para administradores.
        </p>
      )}

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Mesas ocupadas", value: `${floor.stats.occupied} / ${floor.tables.length}` },
          { label: "Pedidos en curso", value: floor.stats.openOrders },
          { label: "Avisos pendientes", value: floor.stats.pendingCalls },
          { label: "Consumo abierto", value: formatPrice(floor.stats.openTotalCents) },
        ].map((item) => (
          <div key={item.label} className="card px-4 py-3">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">{item.label}</p>
            <p className="mt-1 font-serif text-2xl font-semibold tabular-nums">{item.value}</p>
          </div>
        ))}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-8">
          <section aria-labelledby="orders-title" className="space-y-3">
            <h2 id="orders-title" className="font-serif text-2xl font-semibold">
              Pedidos en curso
            </h2>
            {floor.activeOrders.length === 0 ? (
              <p className="card p-4 text-muted">No hay pedidos pendientes. 🍕</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {floor.activeOrders.map((order) => (
                  <li key={order.id} className="card space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">
                        Mesa {order.tableNumber}{" "}
                        <span className="text-sm font-normal text-muted">· {minutesAgo(order.created_at, now)}</span>
                      </p>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <ul className="text-sm">
                      {order.order_items.map((item) => (
                        <li key={item.id}>
                          <strong>{item.quantity}×</strong> {item.product_name}
                        </li>
                      ))}
                    </ul>
                    {order.notes && <p className="rounded bg-accent-soft px-2 py-1 text-sm">📝 {order.notes}</p>}
                    <div className="flex flex-wrap items-start gap-2">
                      {order.status === "received" && (
                        <ActionButton
                          action={setOrderStatus.bind(null, order.id, "preparing")}
                          className="btn-primary"
                          pendingLabel="Guardando…"
                        >
                          Pasar a cocina
                        </ActionButton>
                      )}
                      {order.status === "preparing" && (
                        <ActionButton
                          action={setOrderStatus.bind(null, order.id, "delivered")}
                          className="btn-primary"
                          pendingLabel="Guardando…"
                        >
                          Marcar entregado
                        </ActionButton>
                      )}
                      <ActionButton
                        action={setOrderStatus.bind(null, order.id, "cancelled")}
                        confirm="¿Cancelar el pedido?"
                        pendingLabel="Cancelando…"
                      >
                        Cancelar
                      </ActionButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="tables-title" className="space-y-3">
            <h2 id="tables-title" className="font-serif text-2xl font-semibold">
              Mesas
            </h2>
            {floor.tables.length === 0 ? (
              <p className="card p-4 text-muted">Todavía no hay mesas. Un administrador puede crearlas en «Mesas y QR».</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {floor.tables.map((table) => (
                  <TableCard key={table.id} table={table} now={now} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-labelledby="calls-title" className="space-y-3">
          <h2 id="calls-title" className="font-serif text-2xl font-semibold">
            Avisos
          </h2>
          {floor.calls.length === 0 ? (
            <p className="card p-4 text-muted">Nadie está llamando. ✨</p>
          ) : (
            <ul className="space-y-3">
              {floor.calls.map((call) => {
                const table = floor.tables.find((t) => t.sessionId === call.session_id);
                return (
                  <li
                    key={call.id}
                    className={`card space-y-2 p-4 ${call.kind === "bill" ? "border-accent" : "border-amber-400"}`}
                  >
                    <p className="font-semibold">
                      {call.kind === "bill" ? "🧾" : "🙋"} Mesa {call.tableNumber}{" "}
                      {call.kind === "bill" ? "pidió la cuenta" : "llama al mozo"}
                    </p>
                    <p className="text-sm text-muted">{minutesAgo(call.created_at, now)}</p>
                    {call.kind === "bill" && table && (
                      <p className="text-lg font-semibold tabular-nums">{formatPrice(table.totalCents)}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {call.kind === "bill" && table?.sessionId ? (
                        table.canClose ? (
                          <ActionButton
                            action={closeSession.bind(null, table.sessionId)}
                            className="btn-primary"
                            confirm={`¿Cobrado ${formatPrice(table.totalCents)}?`}
                            pendingLabel="Cerrando…"
                          >
                            Cobrar y liberar mesa
                          </ActionButton>
                        ) : (
                          <p className="text-sm text-danger">Quedan pedidos sin entregar.</p>
                        )
                      ) : (
                        <ActionButton action={attendCall.bind(null, call.id)} className="btn-primary" pendingLabel="Guardando…">
                          Atendido
                        </ActionButton>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

function TableCard({ table, now }: { table: FloorTable; now: Date }) {
  return (
    <li className={`card flex flex-col gap-2 border-2 p-4 ${STATUS_STYLES[table.status]}`}>
      <div className="flex items-center justify-between">
        <p className="font-serif text-2xl font-semibold">Mesa {table.number}</p>
        <span className="text-xs text-muted">{table.seats} lug.</span>
      </div>
      <p className="flex items-center gap-2 text-sm font-medium">
        <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT[table.status]}`} aria-hidden="true" />
        {TABLE_STATUS_LABELS[table.status]}
      </p>
      {table.status !== "free" && (
        <>
          <p className="font-semibold tabular-nums">{formatPrice(table.totalCents)}</p>
          <p className="text-xs text-muted">
            {table.openOrders > 0 ? `${table.openOrders} pedido(s) en curso` : "Todo entregado"}
            {table.since && ` · ${minutesAgo(table.since, now)}`}
          </p>
          {table.sessionId && table.canClose && (
            <ActionButton
              action={closeSession.bind(null, table.sessionId)}
              className="btn-secondary px-3 py-1 text-xs"
              confirm="¿Cobrada?"
              pendingLabel="Cerrando…"
            >
              Cobrar y liberar
            </ActionButton>
          )}
        </>
      )}
    </li>
  );
}
