import { z } from "zod";

import type { Database } from "@/lib/supabase/database.types";
import { normalizeAllergens, normalizeDietary } from "./dietary";

type Enums = Database["public"]["Enums"];
export type ProductCategory = Enums["product_category"];
export type OrderStatus = Enums["order_status"];
export type SessionStatus = Enums["session_status"];
export type StaffRole = Enums["staff_role"];

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  pizza: "Pizzas",
  bebida: "Bebidas",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  received: "Recibido",
  preparing: "En preparación",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

/** Siguiente paso de un pedido para el personal (null si ya no avanza). */
export const NEXT_ORDER_STATUS: Record<OrderStatus, OrderStatus | null> = {
  received: "preparing",
  preparing: "delivered",
  delivered: null,
  cancelled: null,
};

// --- Respuesta de get_table_state: se valida porque viene de fuera del proceso. ---

const menuProductSchema = z.object({
  // Etiquetas y alérgenos: valores desconocidos se descartan; si faltan (BD sin migrar), lista vacía.
  dietary: z.array(z.string()).default([]).transform(normalizeDietary),
  allergens: z.array(z.string()).default([]).transform(normalizeAllergens),
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  category: z.enum(["pizza", "bebida"]),
  priceCents: z.number().int().positive(),
  available: z.boolean(),
});

const orderSchema = z.object({
  id: z.uuid(),
  status: z.enum(["received", "preparing", "delivered", "cancelled"]),
  createdAt: z.string(),
  totalCents: z.number().int().nonnegative(),
  notes: z.string().nullable(),
  items: z.array(
    z.object({ name: z.string(), quantity: z.number().int().positive(), unitPriceCents: z.number().int().positive() }),
  ),
});

export const tableStateSchema = z.object({
  table: z.object({ number: z.number().int() }),
  products: z.array(menuProductSchema),
  session: z
    .object({
      status: z.enum(["open", "bill_requested", "closed"]),
      totalCents: z.number().int().nonnegative(),
      waiterCalled: z.boolean(),
      orders: z.array(orderSchema),
    })
    .nullable(),
});

export type MenuProduct = z.infer<typeof menuProductSchema>;
export type TableOrder = z.infer<typeof orderSchema>;
export type TableState = z.infer<typeof tableStateSchema>;

/** Token del QR de una mesa: 32 caracteres hexadecimales. */
export const tableTokenSchema = z.string().regex(/^[0-9a-f]{32}$/);
