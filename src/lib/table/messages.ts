/** Mensajes para el cliente a partir de los códigos que devuelven las funciones SQL. */

export type OrderError = "invalid_table" | "invalid_items" | "bill_requested" | "unavailable" | "out_of_stock";

export function orderErrorMessage(error: string | undefined, productName?: string | null): string {
  switch (error) {
    case "out_of_stock":
      return productName
        ? `Nos quedamos sin ${productName}. Sacala del pedido o elegí otra.`
        : "Uno de los productos se quedó sin stock.";
    case "unavailable":
      return productName
        ? `${productName} ya no está disponible.`
        : "Uno de los productos ya no está disponible.";
    case "bill_requested":
      return "Ya pediste la cuenta, así que no se pueden sumar pedidos. Llamá al mozo si querés algo más.";
    case "invalid_items":
      return "El pedido no es válido. Revisá las cantidades (máximo 20 por producto).";
    case "invalid_table":
      return "Este QR ya no es válido. Pedile al mozo uno nuevo.";
    default:
      return "No pudimos enviar el pedido. Probá de nuevo en unos segundos.";
  }
}

export function waiterMessage(result: string): { ok: boolean; message: string } {
  switch (result) {
    case "ok":
      return { ok: true, message: "Listo, el mozo ya viene." };
    case "already_called":
      return { ok: true, message: "Ya avisamos al mozo, enseguida llega." };
    case "invalid_table":
      return { ok: false, message: "Este QR ya no es válido. Pedile al mozo uno nuevo." };
    default:
      return { ok: false, message: "No pudimos llamar al mozo. Probá de nuevo." };
  }
}

export function billMessage(result: string): { ok: boolean; message: string } {
  switch (result) {
    case "ok":
      return { ok: true, message: "Pedimos tu cuenta. El mozo te la acerca enseguida." };
    case "already_requested":
      return { ok: true, message: "Tu cuenta ya está pedida, el mozo está en camino." };
    case "nothing_to_pay":
      return { ok: false, message: "Todavía no hay consumos en la mesa." };
    case "invalid_table":
      return { ok: false, message: "Este QR ya no es válido. Pedile al mozo uno nuevo." };
    default:
      return { ok: false, message: "No pudimos pedir la cuenta. Probá de nuevo." };
  }
}
