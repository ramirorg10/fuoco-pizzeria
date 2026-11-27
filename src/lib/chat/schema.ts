import { z } from "zod";

export const MAX_CHAT_MESSAGE = 500;
export const MAX_CHAT_HISTORY = 10;

/** Un turno previo de la conversación (lo guarda el cliente; el servidor no tiene estado). */
export const chatTurnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(1200),
});

export const chatRequestSchema = z.object({
  message: z
    .string({ message: "Escriba su pregunta" })
    .trim()
    .min(1, { message: "Escriba su pregunta" })
    .max(MAX_CHAT_MESSAGE, { message: `Máximo ${MAX_CHAT_MESSAGE} caracteres` }),
  history: z.array(chatTurnSchema).max(MAX_CHAT_HISTORY).default([]),
});

export type ChatTurn = z.infer<typeof chatTurnSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const MAX_ORDER_LINES = 10;
export const MAX_ORDER_QUANTITY = 10;

/**
 * Línea de una propuesta de pedido, ya validada contra la carta real: el nombre y el precio
 * salen de la base, nunca del modelo.
 */
export const chatOrderLineSchema = z.object({
  productId: z.uuid(),
  name: z.string().min(1).max(200),
  quantity: z.number().int().min(1).max(MAX_ORDER_QUANTITY),
  unitPriceCents: z.number().int().nonnegative(),
});

export const chatOrderSchema = z.object({
  items: z.array(chatOrderLineSchema).min(1).max(MAX_ORDER_LINES),
});

export type ChatOrderLine = z.infer<typeof chatOrderLineSchema>;
export type ChatOrder = z.infer<typeof chatOrderSchema>;

/** Respuesta del asistente al cliente. */
export const chatReplySchema = z.object({
  answer: z.string().trim().min(1).max(1200),
  needsWaiter: z.boolean(),
  /** El asistente no está configurado o no responde: solo queda el mozo. */
  unavailable: z.boolean().optional(),
  /** Propuesta de pedido para que el cliente la confirme con un toque (nunca se envía sola). */
  order: chatOrderSchema.optional(),
});

export type ChatReply = z.infer<typeof chatReplySchema>;

/** Textos fijos del chat. Trato de usted (el resto de la app usa voseo). */
export const CHAT_MESSAGES = {
  fallback: "Ahora no puedo responderle. Si desea, toque «Llamar al mozo» y le pasamos su pregunta.",
  unavailable: "El asistente no está disponible en este momento. Puede consultarle al mozo.",
  rateLimited: "Hizo muchas preguntas seguidas. Espere un minuto o consulte al mozo.",
  invalid: "No entendimos el mensaje. Escriba su pregunta en hasta 500 caracteres.",
  invalidTable: "Este código QR ya no es válido. Pídale al mozo uno nuevo.",
  billRequested:
    "Su mesa ya pidió la cuenta, así que no puedo sumar pedidos. Si necesita algo más, toque «Llamar al mozo».",
  orderNothingAvailable:
    "No encontré esos productos disponibles en la carta, así que no armé ningún pedido. ¿Desea elegir otra cosa?",
  orderProposed: "Le preparé este pedido. Revíselo y toque «Confirmar pedido» para enviarlo.",
  orderPartial: "Dejé afuera lo que no está disponible en la carta.",
  orderSent: "Listo, su pedido ya está en la cocina. Puede seguirlo en «Mi mesa».",
  orderAdded: "Lo agregué al carrito. Puede revisarlo y enviarlo desde la carta.",
  orderFailed: "No pudimos enviar el pedido. Pruebe de nuevo en unos segundos.",
  orderInvalid: "El pedido no es válido. Revise las cantidades e inténtelo de nuevo.",
} as const;

/** Mensaje para el chat a partir del código de error de `place_order` (en trato de usted). */
export function chatOrderErrorMessage(error: string | undefined, productName?: string | null): string {
  switch (error) {
    case "out_of_stock":
      return productName
        ? `Nos quedamos sin ${productName}. Si desea, pídame otra cosa.`
        : "Uno de los productos se quedó sin stock. Si desea, pídame otra cosa.";
    case "unavailable":
      return productName ? `${productName} ya no está disponible.` : "Uno de los productos ya no está disponible.";
    case "bill_requested":
      return CHAT_MESSAGES.billRequested;
    case "invalid_items":
      return CHAT_MESSAGES.orderInvalid;
    case "invalid_table":
      return CHAT_MESSAGES.invalidTable;
    default:
      return CHAT_MESSAGES.orderFailed;
  }
}
