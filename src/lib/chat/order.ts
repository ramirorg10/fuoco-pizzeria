import type { TableState } from "@/lib/menu/types";
import { CHAT_MESSAGES, MAX_ORDER_LINES, MAX_ORDER_QUANTITY, type ChatOrder, type ChatReply } from "./schema";

type ProposedItem = { productId: string; quantity: number };

/**
 * Valida la propuesta de pedido del modelo contra la carta real de la mesa:
 * descarta ids inexistentes o no disponibles, suma cantidades repetidas (con tope por línea) y
 * toma nombre y precio de la base, nunca del modelo. Devuelve `null` si no queda nada.
 */
export function validateOrderProposal(
  items: readonly ProposedItem[],
  products: TableState["products"],
): { order: ChatOrder | null; dropped: boolean } {
  const available = new Map(products.filter((p) => p.available).map((p) => [p.id, p]));
  const quantities = new Map<string, number>();
  let dropped = false;
  for (const item of items) {
    if (!available.has(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1) {
      dropped = true;
      continue;
    }
    quantities.set(item.productId, Math.min(MAX_ORDER_QUANTITY, (quantities.get(item.productId) ?? 0) + item.quantity));
  }

  const lines = [...quantities].slice(0, MAX_ORDER_LINES).map(([productId, quantity]) => {
    const product = available.get(productId)!;
    return { productId, name: product.name, quantity, unitPriceCents: product.priceCents };
  });
  return { order: lines.length > 0 ? { items: lines } : null, dropped };
}

/** «2 × Muzzarella y 1 × Cerveza artesanal», con las líneas ya validadas (datos de la base). */
export function orderSummary(order: ChatOrder): string {
  const parts = order.items.map((item) => `${item.quantity} × ${item.name}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : parts[0];
}

/**
 * Texto que acompaña a una propuesta de pedido. Es siempre fijo (`CHAT_MESSAGES.orderProposed`)
 * más un resumen armado desde la base: el texto del modelo nunca llega al cliente, para que no
 * pueda dar a entender que el pedido ya se hizo.
 */
export function proposalAnswer(order: ChatOrder, dropped: boolean): string {
  const text = `${CHAT_MESSAGES.orderProposed} Pedido: ${orderSummary(order)}.`;
  return (dropped ? `${text} ${CHAT_MESSAGES.orderPartial}` : text).slice(0, 1200);
}

/**
 * Convierte la respuesta del modelo en la respuesta al cliente. Si el modelo propuso un pedido:
 * con la cuenta pedida no se ofrece (y se explica); si no queda nada válido, se dice; si se
 * descartó algo, se aclara. Con un pedido válido, el texto es siempre el fijo (nunca el del
 * modelo). Nunca se envía nada: el cliente confirma con un botón.
 */
export function resolveOrderProposal(
  reply: { answer: string; needsWaiter: boolean; order?: { items: readonly ProposedItem[] } },
  state: Pick<TableState, "products" | "session">,
): ChatReply {
  const { order: proposal, ...base } = reply;
  if (!proposal) return base;

  if (state.session?.status === "bill_requested") {
    return { answer: CHAT_MESSAGES.billRequested, needsWaiter: true };
  }

  const { order, dropped } = validateOrderProposal(proposal.items, state.products);
  if (!order) return { answer: CHAT_MESSAGES.orderNothingAvailable, needsWaiter: base.needsWaiter };
  return { needsWaiter: base.needsWaiter, answer: proposalAnswer(order, dropped), order };
}
