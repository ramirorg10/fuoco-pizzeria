import "server-only";

import { createClient } from "@/lib/supabase/server";
import { buildFloor, type Floor } from "./floor";
import { requireAdmin, requireStaff } from "./session";

// Capa de acceso a datos del panel: cada función comprueba el rol antes de leer
// (directriz D-04), además de la RLS de Postgres.

/** Vista del salón para el personal. La RLS ya limita la lectura a miembros de `staff`. */
export async function getFloor(): Promise<Floor> {
  await requireStaff();
  const supabase = await createClient();

  const [tables, sessions, calls] = await Promise.all([
    supabase.from("dining_tables").select("id, number, seats, is_active").order("number"),
    supabase.from("table_sessions").select("id, table_id, status, opened_at, bill_requested_at").neq("status", "closed"),
    supabase.from("waiter_calls").select("id, session_id, table_id, kind, created_at, note").is("attended_at", null),
  ]);

  for (const result of [tables, sessions, calls]) {
    if (result.error) {
      console.error("getFloor", result.error.code, result.error.message);
      throw new Error("No se pudo cargar el salón");
    }
  }

  const sessionIds = (sessions.data ?? []).map((s) => s.id);
  const orders =
    sessionIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from("orders")
          .select("id, session_id, table_id, status, total_cents, created_at, notes, order_items(id, product_name, quantity)")
          .in("session_id", sessionIds)
          .order("created_at");

  if (orders.error) {
    console.error("getFloor orders", orders.error.code, orders.error.message);
    throw new Error("No se pudo cargar el salón");
  }

  return buildFloor({
    tables: tables.data ?? [],
    sessions: sessions.data ?? [],
    orders: orders.data ?? [],
    calls: calls.data ?? [],
  });
}

export async function listProducts() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("category")
    .order("position")
    .order("name");
  if (error) {
    console.error("listProducts", error.code, error.message);
    throw new Error("No se pudo cargar la carta");
  }
  return data;
}

export async function getProduct(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error("getProduct", error.code, error.message);
    throw new Error("No se pudo cargar el producto");
  }
  return data;
}

/** Mesas con su token de QR. El token solo lo puede leer un admin (función table_tokens). */
export async function listTables() {
  await requireAdmin();
  const supabase = await createClient();
  const [tables, tokens] = await Promise.all([
    supabase.from("dining_tables").select("id, number, seats, is_active").order("number"),
    supabase.rpc("table_tokens"),
  ]);
  if (tables.error || tokens.error) {
    const error = tables.error ?? tokens.error;
    console.error("listTables", error?.code, error?.message);
    throw new Error("No se pudieron cargar las mesas");
  }
  const tokenById = new Map(tokens.data.map((row) => [row.id, row.token]));
  return tables.data.flatMap((table) => {
    const token = tokenById.get(table.id);
    return token ? [{ ...table, token }] : [];
  });
}
