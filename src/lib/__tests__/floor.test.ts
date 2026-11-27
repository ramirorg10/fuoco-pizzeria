import { describe, expect, it } from "vitest";

import { buildFloor, minutesAgo } from "@/lib/staff/floor";

const t = (id: string, number: number, is_active = true) => ({ id, number, seats: 4, is_active });
const session = (id: string, table_id: string, status: "open" | "bill_requested" = "open") => ({
  id,
  table_id,
  status,
  opened_at: "2026-11-27T20:00:00Z",
  bill_requested_at: null,
});
const order = (id: string, session_id: string, table_id: string, status: "received" | "preparing" | "delivered" | "cancelled", total_cents: number, created_at = "2026-11-27T20:05:00Z") => ({
  id,
  session_id,
  table_id,
  status,
  total_cents,
  created_at,
  notes: null,
  order_items: [{ id: `${id}-1`, product_name: "Muzzarella", quantity: 1 }],
});

describe("buildFloor", () => {
  const floor = buildFloor({
    tables: [t("t3", 3), t("t1", 1), t("t2", 2), t("t9", 9, false)],
    sessions: [session("s1", "t1"), session("s2", "t2", "bill_requested"), session("s3", "t3")],
    orders: [
      order("o1", "s1", "t1", "preparing", 1000, "2026-11-27T20:10:00Z"),
      order("o2", "s1", "t1", "cancelled", 5000),
      order("o3", "s2", "t2", "delivered", 3000),
      order("o4", "s3", "t3", "received", 2000, "2026-11-27T20:01:00Z"),
    ],
    calls: [
      { id: "c1", session_id: "s3", table_id: "t3", kind: "waiter", created_at: "2026-11-27T20:02:00Z", note: "¿La fugazzeta es apta celíaco?" },
      { id: "c2", session_id: "s2", table_id: "t2", kind: "bill", created_at: "2026-11-27T20:01:00Z", note: null },
    ],
  });

  it("ordena las mesas activas y oculta las deshabilitadas", () => {
    expect(floor.tables.map((x) => x.number)).toEqual([1, 2, 3]);
  });

  it("calcula estado, total sin cancelados y si se puede cobrar", () => {
    const [m1, m2, m3] = floor.tables;
    expect(m1).toMatchObject({ status: "occupied", totalCents: 1000, openOrders: 1, canClose: false });
    expect(m2).toMatchObject({ status: "bill", totalCents: 3000, openOrders: 0, canClose: true });
    expect(m3).toMatchObject({ status: "waiter", totalCents: 2000, canClose: false });
  });

  it("lista pedidos en curso y avisos por antigüedad, con número de mesa", () => {
    expect(floor.activeOrders.map((o) => [o.id, o.tableNumber])).toEqual([
      ["o4", 3],
      ["o1", 1],
    ]);
    expect(floor.calls.map((c) => c.id)).toEqual(["c2", "c1"]);
    // La consulta del cliente llega con el aviso.
    expect(floor.calls.find((c) => c.id === "c1")).toMatchObject({ tableNumber: 3, note: "¿La fugazzeta es apta celíaco?" });
  });

  it("resume el salón", () => {
    expect(floor.stats).toEqual({ occupied: 3, free: 0, openOrders: 2, pendingCalls: 2, openTotalCents: 6000 });
  });

  it("una mesa deshabilitada con la cuenta abierta sigue en el salón", () => {
    const floor2 = buildFloor({ tables: [t("x", 5, false)], sessions: [session("sx", "x")], orders: [], calls: [] });
    expect(floor2.tables.map((x) => x.number)).toEqual([5]);
  });

  it("una mesa sin sesión está libre", () => {
    const empty = buildFloor({ tables: [t("a", 1)], sessions: [], orders: [], calls: [] });
    expect(empty.tables[0]).toMatchObject({ status: "free", totalCents: 0, canClose: false, sessionId: null });
    expect(empty.stats.free).toBe(1);
  });
});

describe("minutesAgo", () => {
  const now = new Date("2026-11-27T21:00:00Z");
  it.each([
    ["2026-11-27T21:00:30Z", "recién"],
    ["2026-11-27T20:59:30Z", "recién"],
    ["2026-11-27T20:55:00Z", "hace 5 min"],
    ["2026-11-27T19:35:00Z", "hace 1 h 25 min"],
  ])("%s → %s", (iso, text) => {
    expect(minutesAgo(iso, now)).toBe(text);
  });
});
