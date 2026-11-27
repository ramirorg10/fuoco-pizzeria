"use server";

import { z } from "zod";

import { tableTokenSchema, type TableState } from "@/lib/menu/types";
import { MAX_CART_LINES, MAX_QUANTITY_PER_PRODUCT } from "@/lib/table/cart";
import { billMessage, orderErrorMessage, waiterMessage } from "@/lib/table/messages";
import { getTableState } from "@/lib/table/queries";
import { createClient } from "@/lib/supabase/server";

export type TableActionResult = {
  ok: boolean;
  message: string;
  /** Estado actualizado para pintar sin esperar al siguiente aviso en tiempo real. */
  state: TableState | null;
  /** El QR ya no es válido (token inexistente o mesa desactivada). */
  invalidTable?: boolean;
  /** Código de error de un pedido (p. ej. `out_of_stock`), para que el chat lo explique con su propio tono. */
  error?: string;
  /** Producto involucrado en el error, si lo hay. */
  productName?: string | null;
};

const orderInputSchema = z.object({
  token: tableTokenSchema,
  items: z
    .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_PRODUCT) }))
    .min(1)
    .max(MAX_CART_LINES),
  notes: z.string().trim().max(280).optional(),
});

/** Consulta opcional que acompaña al aviso al mozo (por ejemplo, la pregunta hecha al asistente). */
const waiterNoteSchema = z.string().trim().max(300).optional();

const orderResultSchema = z.object({
  ok: z.boolean(),
  error: z.string().optional(),
  productName: z.string().nullable().optional(),
});

const INVALID_QR = "Este QR ya no es válido. Pedile al mozo uno nuevo.";

async function freshState(token: string) {
  try {
    return await getTableState(token);
  } catch {
    return null;
  }
}

export async function placeOrder(input: {
  token: string;
  items: { productId: string; quantity: number }[];
  notes?: string;
}): Promise<TableActionResult> {
  const parsed = orderInputSchema.safeParse(input);
  if (!parsed.success) {
    const token = tableTokenSchema.safeParse(input?.token).success ? input.token : null;
    if (!token) return { ok: false, message: INVALID_QR, state: null, invalidTable: true, error: "invalid_table" };
    return { ok: false, message: orderErrorMessage("invalid_items"), state: await freshState(token), error: "invalid_items" };
  }

  const { token, items, notes } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_token: token,
    p_items: items,
    p_notes: notes || null,
  });

  if (error) {
    console.error("place_order", error.code, error.message);
    return { ok: false, message: orderErrorMessage(undefined), state: await freshState(token) };
  }

  const result = orderResultSchema.safeParse(data);
  if (!result.success || !result.data.ok) {
    return {
      ok: false,
      message: orderErrorMessage(result.data?.error, result.data?.productName),
      state: await freshState(token),
      invalidTable: result.data?.error === "invalid_table",
      error: result.data?.error,
      productName: result.data?.productName,
    };
  }

  return { ok: true, message: "¡Pedido enviado a la cocina!", state: await freshState(token) };
}

async function simpleTableAction(
  rpcName: "call_waiter" | "request_bill",
  token: string,
  toMessage: (result: string) => { ok: boolean; message: string },
  extraArgs: { p_note?: string | null } = {},
): Promise<TableActionResult> {
  if (!tableTokenSchema.safeParse(token).success) {
    return { ok: false, message: INVALID_QR, state: null, invalidTable: true };
  }

  const supabase = await createClient();
  const { data, error } =
    rpcName === "call_waiter"
      ? await supabase.rpc("call_waiter", { p_token: token, ...extraArgs })
      : await supabase.rpc("request_bill", { p_token: token });
  if (error) {
    console.error(rpcName, error.code, error.message);
    return { ...toMessage("error"), ok: false, state: await freshState(token) };
  }
  const result = String(data);
  return { ...toMessage(result), state: await freshState(token), invalidTable: result === "invalid_table" };
}

export async function callWaiter(token: string, note?: string): Promise<TableActionResult> {
  const parsedNote = waiterNoteSchema.safeParse(note);
  if (!parsedNote.success) {
    return { ok: false, message: "La consulta es demasiado larga (máximo 300 caracteres).", state: await freshState(token) };
  }
  return simpleTableAction("call_waiter", token, waiterMessage, { p_note: parsedNote.data || null });
}

export async function requestBill(token: string): Promise<TableActionResult> {
  return simpleTableAction("request_bill", token, billMessage);
}
