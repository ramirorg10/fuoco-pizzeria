import { describe, expect, it } from "vitest";

import { billMessage, orderErrorMessage, waiterMessage } from "@/lib/table/messages";

describe("orderErrorMessage", () => {
  it("nombra el producto agotado sin revelar cantidades", () => {
    const message = orderErrorMessage("out_of_stock", "Fugazzeta");
    expect(message).toContain("Fugazzeta");
    expect(message).not.toMatch(/\d/);
  });

  it.each(["unavailable", "bill_requested", "invalid_items", "invalid_table", undefined, "otro"])(
    "tiene mensaje para %s",
    (code) => {
      expect(orderErrorMessage(code).length).toBeGreaterThan(10);
    },
  );

  it("sin nombre de producto usa un mensaje genérico", () => {
    expect(orderErrorMessage("out_of_stock")).toContain("sin stock");
    expect(orderErrorMessage("unavailable", null)).toContain("ya no está disponible");
  });
});

describe("waiterMessage y billMessage", () => {
  it("tratan como éxito los casos idempotentes", () => {
    expect(waiterMessage("already_called").ok).toBe(true);
    expect(billMessage("already_requested").ok).toBe(true);
  });

  it("devuelven error en los casos inválidos", () => {
    expect(waiterMessage("invalid_table").ok).toBe(false);
    expect(waiterMessage("raro").ok).toBe(false);
    expect(billMessage("nothing_to_pay")).toEqual({ ok: false, message: "Todavía no hay consumos en la mesa." });
    expect(billMessage("invalid_table").ok).toBe(false);
    expect(billMessage("raro").ok).toBe(false);
    expect(billMessage("ok").ok).toBe(true);
    expect(waiterMessage("ok").ok).toBe(true);
  });
});
