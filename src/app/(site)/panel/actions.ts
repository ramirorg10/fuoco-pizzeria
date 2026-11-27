"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { zodFieldErrors } from "@/lib/auth/schema";
import type { FormState } from "@/lib/forms";
import type { OrderStatus } from "@/lib/menu/types";
import { readProductForm, productFormSchema, stockDeltaSchema, tableFormSchema, tableSeatsSchema, uuidSchema } from "@/lib/menu/product-schema";
import { requireAdmin, requireStaff } from "@/lib/staff/session";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; message: string };

const GENERIC_ERROR = "No se pudo completar la acción. Probá de nuevo.";
const ORDER_STATUSES: readonly OrderStatus[] = ["preparing", "delivered", "cancelled"];

/** Traduce los errores conocidos de las funciones SQL (mensajes propios) y oculta el resto. */
function dbError(scope: string, error: { code?: string; message: string }): ActionResult {
  console.error(scope, error.code, error.message);
  const known: Record<string, string> = {
    "Hay pedidos sin entregar": "Hay pedidos sin entregar: entregalos o cancelalos antes de cobrar.",
    "La mesa no tiene una cuenta abierta": "La mesa ya estaba libre.",
    "La mesa ya está cerrada": "La mesa ya se cobró.",
    "Producto sin control de stock": "Este producto no lleva control de stock. Editalo para asignarle una cantidad.",
    "La mesa tiene la cuenta abierta": "La mesa tiene la cuenta abierta: cobrala antes de deshabilitarla.",
    "Mesa no encontrada": "La mesa ya no existe.",
  };
  const match = Object.keys(known).find((key) => error.message.includes(key));
  if (match) return { ok: false, message: known[match] };
  if (error.message.includes("Transición no permitida")) {
    return { ok: false, message: "Ese pedido ya cambió de estado. Actualizamos la pantalla." };
  }
  return { ok: false, message: GENERIC_ERROR };
}

function done(message: string, ...paths: string[]): ActionResult {
  for (const path of ["/panel", ...paths]) revalidatePath(path);
  return { ok: true, message };
}

// ---------------------------------------------------------------- Salón (mozo y admin)

export async function setOrderStatus(orderId: string, status: OrderStatus): Promise<ActionResult> {
  await requireStaff();
  if (!uuidSchema.safeParse(orderId).success || !ORDER_STATUSES.includes(status)) {
    return { ok: false, message: "Pedido no válido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: status });
  if (error) return dbError("setOrderStatus", error);
  const labels: Record<string, string> = {
    preparing: "Pedido en preparación.",
    delivered: "Pedido entregado.",
    cancelled: "Pedido cancelado y stock devuelto.",
  };
  return done(labels[status], "/panel/carta");
}

export async function attendCall(callId: string): Promise<ActionResult> {
  await requireStaff();
  if (!uuidSchema.safeParse(callId).success) return { ok: false, message: "Llamada no válida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("attend_call", { p_call_id: callId });
  if (error) return dbError("attendCall", error);
  return done("Llamada atendida.");
}

export async function closeSession(sessionId: string): Promise<ActionResult> {
  await requireStaff();
  if (!uuidSchema.safeParse(sessionId).success) return { ok: false, message: "Mesa no válida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_session", { p_session_id: sessionId });
  if (error) return dbError("closeSession", error);
  return done("Mesa cobrada y liberada.");
}

// ---------------------------------------------------------------- Carta y stock (admin)

export async function adjustStock(productId: string, delta: number): Promise<ActionResult> {
  await requireAdmin();
  if (!uuidSchema.safeParse(productId).success || !stockDeltaSchema.safeParse(delta).success) {
    return { ok: false, message: "Ajuste no válido." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("adjust_stock", { p_product_id: productId, p_delta: delta });
  if (error) return dbError("adjustStock", error);
  return done(`Stock actualizado: ${data} unidades.`, "/panel/carta");
}

export async function setProductActive(productId: string, active: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!uuidSchema.safeParse(productId).success || !z.boolean().safeParse(active).success) {
    return { ok: false, message: "Producto no válido." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").update({ is_active: active }).eq("id", productId).select("id");
  if (error) return dbError("setProductActive", error);
  if (data.length === 0) return { ok: false, message: "El producto no existe." };
  return done(active ? "Producto visible en la carta." : "Producto oculto de la carta.", "/panel/carta");
}

async function saveProduct(productId: string | null, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const { raw, input } = readProductForm(formData);
  const parsed = productFormSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: "Revisá los campos marcados.", fieldErrors: zodFieldErrors(parsed.error), values: raw };
  }

  const { price, ...rest } = parsed.data;
  const row = { ...rest, price_cents: price };
  const supabase = await createClient();
  const result = productId
    ? await supabase.from("products").update(row).eq("id", productId).select("id")
    : await supabase.from("products").insert(row).select("id");

  if (result.error) {
    const failure = dbError("saveProduct", result.error);
    return { status: "error", message: failure.message, values: raw };
  }
  if (result.data.length === 0) return { status: "error", message: "El producto no existe.", values: raw };

  revalidatePath("/panel/carta");
  redirect(`/panel/carta?ok=${productId ? "editado" : "creado"}`);
}

export async function createProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  return saveProduct(null, formData);
}

export async function updateProduct(productId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!uuidSchema.safeParse(productId).success) return { status: "error", message: "Producto no válido." };
  return saveProduct(productId, formData);
}

// ---------------------------------------------------------------- Mesas (admin)

export async function createTable(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = { number: String(formData.get("number") ?? ""), seats: String(formData.get("seats") ?? "") };
  const parsed = tableFormSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: zodFieldErrors(parsed.error), values: raw };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("dining_tables")
    .insert({ number: parsed.data.number, seats: parsed.data.seats });
  if (error) {
    if (error.code === "23505") {
      return { status: "error", fieldErrors: { number: `Ya existe la mesa ${parsed.data.number}.` }, values: raw };
    }
    const failure = dbError("createTable", error);
    return { status: "error", message: failure.message, values: raw };
  }
  revalidatePath("/panel/mesas");
  revalidatePath("/panel");
  return { status: "success", message: `Mesa ${parsed.data.number} creada.` };
}

export async function rotateTableToken(tableId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!uuidSchema.safeParse(tableId).success) return { ok: false, message: "Mesa no válida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_table_token", { p_table_id: tableId });
  if (error) return dbError("rotateTableToken", error);
  return done("QR regenerado: el anterior ya no funciona. Imprimí el nuevo.", "/panel/mesas");
}

export async function setTableActive(tableId: string, active: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!uuidSchema.safeParse(tableId).success || !z.boolean().safeParse(active).success) {
    return { ok: false, message: "Mesa no válida." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("dining_tables").update({ is_active: active }).eq("id", tableId).select("id");
  if (error) return dbError("setTableActive", error);
  if (data.length === 0) return { ok: false, message: "La mesa no existe." };
  return done(active ? "Mesa habilitada." : "Mesa deshabilitada: su QR deja de funcionar.", "/panel/mesas");
}

export async function updateTableSeats(tableId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = { seats: String(formData.get("seats") ?? "") };
  const parsed = tableSeatsSchema.safeParse({ tableId, seats: raw.seats });
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error);
    if (fieldErrors.tableId) return { status: "error", message: "Mesa no válida.", values: raw };
    return { status: "error", fieldErrors, values: raw };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dining_tables")
    .update({ seats: parsed.data.seats })
    .eq("id", parsed.data.tableId)
    .select("number");
  if (error) {
    const failure = dbError("updateTableSeats", error);
    return { status: "error", message: failure.message, values: raw };
  }
  if (data.length === 0) return { status: "error", message: "La mesa no existe.", values: raw };
  revalidatePath("/panel/mesas");
  revalidatePath("/panel");
  const seats = parsed.data.seats;
  return { status: "success", message: `Mesa ${data[0].number}: ${seats} ${seats === 1 ? "lugar" : "lugares"}.` };
}

export async function deleteTable(tableId: string): Promise<ActionResult> {
  await requireAdmin();
  if (!uuidSchema.safeParse(tableId).success) return { ok: false, message: "Mesa no válida." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_table", { p_table_id: tableId });
  if (error) {
    if (error.message.includes("La mesa tiene la cuenta abierta")) {
      console.error("deleteTable", error.code, error.message);
      return { ok: false, message: "La mesa tiene la cuenta abierta: cobrala antes de eliminarla." };
    }
    return dbError("deleteTable", error);
  }
  return done("Mesa eliminada.", "/panel/mesas");
}
