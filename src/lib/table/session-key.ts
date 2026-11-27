import type { TableState } from "@/lib/menu/types";

/**
 * Identifica la cuenta abierta de una mesa con lo que expone `get_table_state` (que no
 * publica el id de la sesión): el primer pedido es fijo durante toda la cuenta.
 * `null` si no hay cuenta abierta. Sirve para descartar estado de UI de una cuenta anterior.
 */
export function tableSessionKey(session: TableState["session"]): string | null {
  if (!session || session.status === "closed") return null;
  return session.orders[0]?.id ?? "sin-pedidos";
}

/** La confirmación de «Pedir la cuenta» solo vale para la cuenta en la que se abrió y si hay algo que cobrar. */
export function isBillConfirmationActive(openedFor: string | null | undefined, session: TableState["session"]): boolean {
  const key = tableSessionKey(session);
  return key !== null && openedFor === key && (session?.totalCents ?? 0) > 0;
}
