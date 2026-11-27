import { describe, expect, it } from "vitest";

import {
  MAX_CART_LINES,
  MAX_QUANTITY_PER_PRODUCT,
  cartCount,
  cartLines,
  cartReducer,
  cartToPayload,
  cartTotal,
  type Cart,
} from "@/lib/table/cart";

const products = [
  { id: "a", name: "Muzzarella", priceCents: 1200000 },
  { id: "b", name: "Agua", priceCents: 250000 },
];

describe("cartReducer", () => {
  it("suma, resta y elimina al llegar a 0", () => {
    let cart: Cart = {};
    cart = cartReducer(cart, { type: "add", productId: "a" });
    cart = cartReducer(cart, { type: "add", productId: "a" });
    expect(cart).toEqual({ a: 2 });
    cart = cartReducer(cart, { type: "remove", productId: "a" });
    cart = cartReducer(cart, { type: "remove", productId: "a" });
    expect(cart).toEqual({});
  });

  it("«add» con cantidad suma sobre lo que ya hay, encadenado sin pisarse", () => {
    let cart: Cart = { a: 1 };
    cart = cartReducer(cart, { type: "add", productId: "a", quantity: 2 });
    cart = cartReducer(cart, { type: "add", productId: "a", quantity: 3 });
    cart = cartReducer(cart, { type: "add", productId: "b", quantity: 1 });
    expect(cart).toEqual({ a: 6, b: 1 });
    expect(cartReducer({ a: 18 }, { type: "add", productId: "a", quantity: 5 }).a).toBe(MAX_QUANTITY_PER_PRODUCT);
  });

  it.each([0, -2, Number.NaN, 0.4])("«add» ignora una cantidad no válida (%s)", (quantity) => {
    const cart = { a: 1 };
    expect(cartReducer(cart, { type: "add", productId: "a", quantity })).toBe(cart);
  });

  it("no pasa del máximo por producto", () => {
    let cart: Cart = { a: MAX_QUANTITY_PER_PRODUCT };
    cart = cartReducer(cart, { type: "add", productId: "a" });
    expect(cart.a).toBe(MAX_QUANTITY_PER_PRODUCT);
    expect(cartReducer({}, { type: "set", productId: "a", quantity: 999 }).a).toBe(MAX_QUANTITY_PER_PRODUCT);
  });

  it("no admite más líneas que el máximo", () => {
    const full = Object.fromEntries(Array.from({ length: MAX_CART_LINES }, (_, i) => [`p${i}`, 1]));
    expect(cartReducer(full, { type: "add", productId: "nuevo" })).toBe(full);
    expect(cartReducer(full, { type: "add", productId: "p0" }).p0).toBe(2);
  });

  it("ignora cantidades no válidas", () => {
    expect(cartReducer({ a: 2 }, { type: "set", productId: "a", quantity: Number.NaN })).toEqual({});
    expect(cartReducer({}, { type: "set", productId: "a", quantity: -3 })).toEqual({});
    expect(cartReducer({}, { type: "remove", productId: "x" })).toEqual({});
    expect(cartReducer({ a: 1 }, { type: "set", productId: "a", quantity: 2.9 })).toEqual({ a: 2 });
  });

  it("vacía el carrito y quita lo que ya no está disponible", () => {
    expect(cartReducer({ a: 1 }, { type: "clear" })).toEqual({});
    const cart = { a: 1, b: 2 };
    expect(cartReducer(cart, { type: "prune", availableIds: new Set(["b"]) })).toEqual({ b: 2 });
    expect(cartReducer(cart, { type: "prune", availableIds: new Set(["a", "b"]) })).toBe(cart);
  });
});

describe("cálculos del carrito", () => {
  it("arma líneas, total, cantidad y payload", () => {
    const cart = { a: 2, b: 1, fantasma: 3 };
    const lines = cartLines(cart, products);
    expect(lines).toHaveLength(2);
    expect(cartTotal(lines)).toBe(2 * 1200000 + 250000);
    expect(cartCount({ a: 2, b: 1 })).toBe(3);
    expect(cartToPayload({ a: 2 })).toEqual([{ productId: "a", quantity: 2 }]);
  });
});
