export const MAX_QUANTITY_PER_PRODUCT = 20;
export const MAX_CART_LINES = 30;

/** Carrito: productId → cantidad. Inmutable para usarlo con useReducer. */
export type Cart = Readonly<Record<string, number>>;

export type CartAction =
  /** Suma `quantity` (1 por defecto) a lo que ya hay, con los topes del carrito. */
  | { type: "add"; productId: string; quantity?: number }
  | { type: "remove"; productId: string }
  | { type: "set"; productId: string; quantity: number }
  | { type: "clear" }
  | { type: "prune"; availableIds: ReadonlySet<string> };

export function cartReducer(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case "add": {
      const amount = Math.floor(action.quantity ?? 1);
      if (!Number.isFinite(amount) || amount <= 0) return cart;
      const current = cart[action.productId] ?? 0;
      if (current === 0 && Object.keys(cart).length >= MAX_CART_LINES) return cart;
      return { ...cart, [action.productId]: Math.min(MAX_QUANTITY_PER_PRODUCT, current + amount) };
    }
    case "remove":
      return cartReducer(cart, { type: "set", productId: action.productId, quantity: (cart[action.productId] ?? 0) - 1 });
    case "set": {
      const quantity = Math.floor(action.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        if (!(action.productId in cart)) return cart;
        const next = { ...cart };
        delete next[action.productId];
        return next;
      }
      return { ...cart, [action.productId]: Math.min(MAX_QUANTITY_PER_PRODUCT, quantity) };
    }
    case "clear":
      return {};
    case "prune": {
      const entries = Object.entries(cart).filter(([id]) => action.availableIds.has(id));
      return entries.length === Object.keys(cart).length ? cart : Object.fromEntries(entries);
    }
  }
}

export type CartLine = { productId: string; name: string; quantity: number; unitPriceCents: number; subtotalCents: number };

export function cartLines(
  cart: Cart,
  products: ReadonlyArray<{ id: string; name: string; priceCents: number }>,
): CartLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  return Object.entries(cart).flatMap(([productId, quantity]) => {
    const product = byId.get(productId);
    if (!product) return [];
    return [{ productId, name: product.name, quantity, unitPriceCents: product.priceCents, subtotalCents: product.priceCents * quantity }];
  });
}

export function cartTotal(lines: readonly CartLine[]) {
  return lines.reduce((sum, line) => sum + line.subtotalCents, 0);
}

export function cartCount(cart: Cart) {
  return Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
}

/** Lo que espera place_order. */
export function cartToPayload(cart: Cart) {
  return Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }));
}
