import type { Metadata } from "next";

import {
  AlertIcon,
  BellIcon,
  ChefIcon,
  ClockIcon,
  NoteIcon,
  ReceiptIcon,
  SparkIcon,
  TableIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/icons";
import { ActionButton } from "@/components/panel/action-button";
import { OrderStatusBadge } from "@/components/table/order-status-badge";
import { formatPrice } from "@/lib/money";
import { TABLE_STATUS_LABELS, minutesAgo, type ActiveOrder, type FloorTable, type TableStatus } from "@/lib/staff/floor";
import { getFloor } from "@/lib/staff/queries";
import { requireStaff } from "@/lib/staff/session";
import { attendCall, closeSession, setOrderStatus } from "./actions";

export const metadata: Metadata = { title: "Salón en vivo" };

const STATUS_STYLES: Record<TableStatus, { card: string; dot: string; label: string; alert: boolean }> = {
  free: { card: "border-border", dot: "bg-border-strong", label: "text-muted", alert: false },
  occupied: { card: "border-sky/40 bg-sky-soft/40", dot: "bg-sky", label: "text-sky", alert: false },
  waiter: { card: "border-amber/70 bg-amber-soft/60 ring-2 ring-amber/25", dot: "bg-amber", label: "text-amber", alert: true },
  bill: { card: "border-accent/70 bg-accent-soft/60 ring-2 ring-accent/25", dot: "bg-accent", label: "text-accent-ink", alert: true },
};

export default async function FloorPage({ searchParams }: PageProps<"/panel">) {
  await requireStaff();
  const [floor, params] = await Promise.all([getFloor(), searchParams]);
  const now = new Date();
  const received = floor.activeOrders.filter((order) => order.status === "received");
  const preparing = floor.activeOrders.filter((order) => order.status === "preparing");

  const kpis = [
    { label: "Mesas ocupadas", value: `${floor.stats.occupied} / ${floor.tables.length}`, Icon: UsersIcon, tone: "bg-sky-soft text-sky" },
    { label: "Pedidos en curso", value: floor.stats.openOrders, Icon: ChefIcon, tone: "bg-amber-soft text-amber" },
    {
      label: "Avisos pendientes",
      value: floor.stats.pendingCalls,
      Icon: BellIcon,
      tone: floor.stats.pendingCalls > 0 ? "bg-accent text-accent-contrast" : "bg-accent-soft text-accent-ink",
    },
    { label: "Consumo abierto", value: formatPrice(floor.stats.openTotalCents), Icon: WalletIcon, tone: "bg-basil-soft text-basil" },
  ];

  return (
    <div className="space-y-10">
      {params.aviso === "solo-admin" && (
        <p role="alert" className="flex items-center gap-2 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          <AlertIcon className="h-4 w-4 shrink-0" />
          Esa sección es solo para administradores.
        </p>
      )}

      <div>
        <p className="eyebrow">Panel</p>
        <h1 className="display mt-1 text-4xl font-semibold">Salón en vivo</h1>
      </div>

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((item) => (
          <div key={item.label} className="card flex items-center gap-3 p-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
              <item.Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">{item.label}</p>
              <p className="display tabular truncate text-2xl font-semibold">{item.value}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="orders-title" className="space-y-4">
            <h2 id="orders-title" className="display text-2xl font-semibold">
              Pedidos en curso
            </h2>
            {floor.activeOrders.length === 0 ? (
              <p className="card flex items-center gap-3 border-dashed p-5 text-muted shadow-none">
                <SparkIcon className="h-5 w-5 text-basil" />
                No hay pedidos pendientes.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <KanbanColumn title="Recibidos" tone="bg-sky" orders={received} now={now} />
                <KanbanColumn title="En preparación" tone="bg-amber" orders={preparing} now={now} />
              </div>
            )}
          </section>

          <section aria-labelledby="tables-title" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="tables-title" className="display text-2xl font-semibold">
                Mesas
              </h2>
              <ul aria-label="Referencias" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {(Object.keys(TABLE_STATUS_LABELS) as TableStatus[]).map((status) => (
                  <li key={status} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATUS_STYLES[status].dot}`} />
                    {TABLE_STATUS_LABELS[status]}
                  </li>
                ))}
              </ul>
            </div>
            {floor.tables.length === 0 ? (
              <p className="card border-dashed p-5 text-muted shadow-none">
                Todavía no hay mesas. Un administrador puede crearlas en «Mesas y QR».
              </p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {floor.tables.map((table) => (
                  <TableCard key={table.id} table={table} now={now} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-labelledby="calls-title" className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <h2 id="calls-title" className="display flex items-center gap-2 text-2xl font-semibold">
            Avisos
            {floor.calls.length > 0 && (
              <span className="tabular flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 font-sans text-xs font-bold text-accent-contrast">
                {floor.calls.length}
              </span>
            )}
          </h2>
          {floor.calls.length === 0 ? (
            <p className="card flex items-center gap-3 border-dashed p-5 text-muted shadow-none">
              <SparkIcon className="h-5 w-5 text-basil" />
              Nadie está llamando.
            </p>
          ) : (
            <ul className="space-y-3">
              {floor.calls.map((call) => {
                const table = floor.tables.find((t) => t.sessionId === call.session_id);
                const isBill = call.kind === "bill";
                return (
                  <li
                    key={call.id}
                    className={`card relative space-y-3 overflow-hidden p-4 pl-5 motion-safe:animate-rise ${
                      isBill ? "border-accent/50" : "border-amber/60"
                    }`}
                  >
                    <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${isBill ? "bg-accent" : "bg-amber"}`} />
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isBill ? "bg-accent-soft text-accent-ink" : "bg-amber-soft text-amber"
                        }`}
                      >
                        {isBill ? <ReceiptIcon className="h-5 w-5" /> : <BellIcon className="h-5 w-5" />}
                      </span>
                      <div>
                        <p className="font-semibold">
                          Mesa {call.tableNumber}{" "}
                          {isBill ? "pidió la cuenta" : call.note ? "pregunta:" : "llama al mozo"}
                        </p>
                        <p className="flex items-center gap-1 text-sm text-muted">
                          <ClockIcon className="h-3.5 w-3.5" />
                          {minutesAgo(call.created_at, now)}
                        </p>
                      </div>
                    </div>
                    {!isBill && call.note && (
                      <blockquote className="rounded-xl border border-amber/30 bg-amber-soft px-3 py-2 text-sm font-medium break-words text-foreground">
                        «{call.note}»
                      </blockquote>
                    )}
                    {isBill && table && (
                      <p className="display tabular text-3xl font-semibold">{formatPrice(table.totalCents)}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {isBill && table?.sessionId ? (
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
                          <p className="flex items-center gap-1.5 text-sm font-medium text-danger">
                            <AlertIcon className="h-4 w-4" />
                            Quedan pedidos sin entregar.
                          </p>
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

function KanbanColumn({ title, tone, orders, now }: { title: string; tone: string; orders: ActiveOrder[]; now: Date }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-3xl bg-surface-2/70 p-3 ring-1 ring-border">
      <h3 className="flex items-center justify-between px-1 pt-1 text-sm font-semibold">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tone}`} />
          {title}
        </span>
        <span className="tabular rounded-full bg-surface px-2 py-0.5 text-xs text-muted ring-1 ring-border">{orders.length}</span>
      </h3>
      {orders.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border-strong p-4 text-center text-sm text-muted">Sin pedidos.</p>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} now={now} />
          ))}
        </ul>
      )}
    </div>
  );
}

function OrderCard({ order, now }: { order: ActiveOrder; now: Date }) {
  return (
    <li className="card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          <span className="display text-lg">Mesa {order.tableNumber}</span>{" "}
          <span className="text-sm font-normal text-muted">· {minutesAgo(order.created_at, now)}</span>
        </p>
        <OrderStatusBadge status={order.status} />
      </div>
      <ul className="space-y-1 text-sm">
        {order.order_items.map((item) => (
          <li key={item.id} className="flex gap-2">
            <strong className="tabular min-w-6 text-accent-ink">{item.quantity}×</strong> {item.product_name}
          </li>
        ))}
      </ul>
      {order.notes && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm text-foreground">
          <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
          {order.notes}
        </p>
      )}
      <div className="flex flex-wrap items-start gap-2 border-t border-border pt-3">
        {order.status === "received" && (
          <ActionButton action={setOrderStatus.bind(null, order.id, "preparing")} className="btn-primary btn-sm" pendingLabel="Guardando…">
            Pasar a cocina
          </ActionButton>
        )}
        {order.status === "preparing" && (
          <ActionButton action={setOrderStatus.bind(null, order.id, "delivered")} className="btn-primary btn-sm" pendingLabel="Guardando…">
            Marcar entregado
          </ActionButton>
        )}
        <ActionButton
          action={setOrderStatus.bind(null, order.id, "cancelled")}
          className="btn-ghost btn-sm text-muted"
          confirm="¿Cancelar el pedido?"
          pendingLabel="Cancelando…"
        >
          Cancelar
        </ActionButton>
      </div>
    </li>
  );
}

function TableCard({ table, now }: { table: FloorTable; now: Date }) {
  const style = STATUS_STYLES[table.status];
  return (
    <li className={`card flex flex-col gap-2 p-4 transition ${style.card}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="display text-2xl font-semibold">Mesa {table.number}</p>
        <span className="flex items-center gap-1 text-xs text-muted" title={`${table.seats} lugares`}>
          <UsersIcon className="h-3.5 w-3.5" />
          <span className="tabular">{table.seats}</span>
          <span className="sr-only"> lugares</span>
        </span>
      </div>
      <p className={`flex items-center gap-2 text-sm font-semibold ${style.label}`}>
        <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
          {style.alert && <span className={`absolute inline-flex h-full w-full rounded-full opacity-70 motion-safe:animate-ping ${style.dot}`} />}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${style.dot}`} />
        </span>
        {TABLE_STATUS_LABELS[table.status]}
      </p>
      {table.status === "free" ? (
        <TableIcon className="mt-auto h-5 w-5 text-border-strong" />
      ) : (
        <>
          <p className="tabular text-lg font-bold">{formatPrice(table.totalCents)}</p>
          <p className="text-xs text-muted">
            {table.openOrders > 0 ? `${table.openOrders} pedido(s) en curso` : "Todo entregado"}
            {table.since && ` · ${minutesAgo(table.since, now)}`}
          </p>
          {table.sessionId && table.canClose && (
            <ActionButton
              action={closeSession.bind(null, table.sessionId)}
              className="btn-secondary btn-sm"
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
