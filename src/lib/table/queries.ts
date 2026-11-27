import "server-only";

import { tableStateSchema, tableTokenSchema, type TableState } from "@/lib/menu/types";
import { createClient } from "@/lib/supabase/server";

/** Estado de una mesa por el token de su QR, o null si el token no es válido. */
export async function getTableState(token: string): Promise<TableState | null> {
  if (!tableTokenSchema.safeParse(token).success) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_table_state", { p_token: token });
  if (error) {
    console.error("get_table_state", error.code, error.message);
    throw new Error("No se pudo cargar la mesa");
  }
  if (data === null) return null;

  const parsed = tableStateSchema.safeParse(data);
  if (!parsed.success) {
    console.error("get_table_state: respuesta inesperada", parsed.error.issues);
    throw new Error("No se pudo cargar la mesa");
  }
  return parsed.data;
}
