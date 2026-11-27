import type { Database } from "@/lib/supabase/database.types";

type Tables = Database["public"]["Tables"];
type DiningTable = Pick<Tables["dining_tables"]["Row"], "id" | "number" | "seats" | "is_active">;
type Session = Pick<Tables["table_sessions"]["Row"], "id" | "table_id" | "status" | "opened_at" | "bill_requested_at">;
type Order = Pick<Tables["orders"]["Row"], "id" | "session_id" | "table_id" | "status" | "total_cents" | "created_at" | "notes"> & {
  order_items: Pick<Tables["order_items"]["Row"], "id" | "product_name" | "quantity">[];
};
type Call = Pick<Tables["waiter_calls"]["Row"], "id" | "session_id" | "table_id" | "kind" | "created_at" | "note">;

export type TableStatus = "free" | "occupied" | "waiter" | "bill";

export const TABLE_STATUS_LABELS: Record<TableStatus, string> = {
  free: "Libre",
  occupied: "Ocupada",
  waiter: "Llama al mozo",
  bill: "Pidió la cuenta",
};

export type FloorTable = {
  id: string;
  number: number;
  seats: number;
  status: TableStatus;
  sessionId: string | null;
  totalCents: number;
  openOrders: number;
  canClose: boolean;
  since: string | null;
};

export type ActiveOrder = Order & { tableNumber: number };
export type PendingCall = Call & { tableNumber: number };

export type Floor = {
  tables: FloorTable[];
  activeOrders: ActiveOrder[];
  calls: PendingCall[];
  stats: { occupied: number; free: number; openOrders: number; pendingCalls: number; openTotalCents: number };
};

const OPEN_ORDER: ReadonlySet<string> = new Set(["received", "preparing"]);

/**
 * Combina mesas, sesiones activas, pedidos y llamadas pendientes en la vista del salón.
 * Prioridad del estado: cuenta > mozo > ocupada > libre.
 */
export function buildFloor(input: {
  tables: DiningTable[];
  sessions: Session[];
  orders: Order[];
  calls: Call[];
}): Floor {
  const numberById = new Map(input.tables.map((t) => [t.id, t.number]));
  const sessionByTable = new Map(input.sessions.map((s) => [s.table_id, s]));

  const tables = input.tables
    // Una mesa deshabilitada sigue visible mientras tenga la cuenta abierta.
    .filter((t) => t.is_active || sessionByTable.has(t.id))
    .sort((a, b) => a.number - b.number)
    .map<FloorTable>((table) => {
      const session = sessionByTable.get(table.id) ?? null;
      const orders = session ? input.orders.filter((o) => o.session_id === session.id) : [];
      const calls = session ? input.calls.filter((c) => c.session_id === session.id) : [];
      const openOrders = orders.filter((o) => OPEN_ORDER.has(o.status)).length;
      const totalCents = orders.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.total_cents, 0);

      let status: TableStatus = "free";
      if (session) status = "occupied";
      if (calls.some((c) => c.kind === "waiter")) status = "waiter";
      if (session?.status === "bill_requested" || calls.some((c) => c.kind === "bill")) status = "bill";

      return {
        id: table.id,
        number: table.number,
        seats: table.seats,
        status,
        sessionId: session?.id ?? null,
        totalCents,
        openOrders,
        canClose: session !== null && openOrders === 0,
        since: session?.opened_at ?? null,
      };
    });

  const activeOrders = input.orders
    .filter((o) => OPEN_ORDER.has(o.status))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((o) => ({ ...o, tableNumber: numberById.get(o.table_id) ?? 0 }));

  const calls = [...input.calls]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c) => ({ ...c, tableNumber: numberById.get(c.table_id) ?? 0 }));

  const occupied = tables.filter((t) => t.status !== "free").length;
  return {
    tables,
    activeOrders,
    calls,
    stats: {
      occupied,
      free: tables.length - occupied,
      openOrders: activeOrders.length,
      pendingCalls: calls.length,
      openTotalCents: tables.reduce((sum, t) => sum + t.totalCents, 0),
    },
  };
}

/** "hace 3 min" a partir de una fecha ISO. */
export function minutesAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "recién";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `hace ${hours} h ${minutes % 60} min`;
}
