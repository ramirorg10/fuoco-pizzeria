import { describe, expect, it } from "vitest";

import type { TableState } from "@/lib/menu/types";
import { isBillConfirmationActive, tableSessionKey } from "@/lib/table/session-key";

type Session = NonNullable<TableState["session"]>;

const order = (id: string): Session["orders"][number] => ({
  id,
  status: "delivered",
  createdAt: "2026-11-27T21:00:00Z",
  totalCents: 1200000,
  notes: null,
  items: [{ name: "Muzzarella", quantity: 1, unitPriceCents: 1200000 }],
});

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const open = (orders: Session["orders"], totalCents = 1200000): Session => ({
  status: "open",
  totalCents,
  waiterCalled: false,
  orders,
});

describe("tableSessionKey", () => {
  it("usa el primer pedido, que no cambia mientras la cuenta sigue abierta", () => {
    expect(tableSessionKey(open([order(A)]))).toBe(A);
    expect(tableSessionKey(open([order(A), order(B)]))).toBe(A);
  });

  it("sin pedidos todavía hay cuenta (p. ej. llamaron al mozo)", () => {
    expect(tableSessionKey(open([], 0))).toBe("sin-pedidos");
  });

  it("sin cuenta o con la cuenta cerrada no hay clave", () => {
    expect(tableSessionKey(null)).toBeNull();
    expect(tableSessionKey({ ...open([order(A)]), status: "closed" })).toBeNull();
  });
});

describe("isBillConfirmationActive", () => {
  it("vale para la misma cuenta con consumo", () => {
    expect(isBillConfirmationActive(A, open([order(A), order(B)]))).toBe(true);
  });

  it("se descarta si el mozo cobró (sin cuenta) o si es otra cuenta", () => {
    expect(isBillConfirmationActive(A, null)).toBe(false);
    expect(isBillConfirmationActive(A, open([order(B)]))).toBe(false);
    expect(isBillConfirmationActive(A, open([], 0))).toBe(false);
  });

  it("no se abre sin consumo ni sin haberla pedido", () => {
    expect(isBillConfirmationActive("sin-pedidos", open([], 0))).toBe(false);
    expect(isBillConfirmationActive(null, open([order(A)]))).toBe(false);
    expect(isBillConfirmationActive(undefined, open([order(A)]))).toBe(false);
  });
});
