import { NextResponse } from "next/server";

import { getTableState } from "@/lib/table/queries";

const NO_STORE = { "Cache-Control": "no-store" };

/** Estado de la mesa para refrescar la pantalla del cliente (tiempo real y polling). */
export async function GET(_request: Request, ctx: RouteContext<"/api/mesa/[token]">) {
  const { token } = await ctx.params;
  try {
    const state = await getTableState(token);
    if (!state) {
      return NextResponse.json({ error: "Mesa no encontrada" }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json(state, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "No se pudo cargar la mesa" }, { status: 503, headers: NO_STORE });
  }
}
