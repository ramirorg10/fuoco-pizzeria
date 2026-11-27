import type { Metadata } from "next";

import { InvalidTable } from "@/components/table/invalid-table";
import { TableApp } from "@/components/table/table-app";
import { getTableState } from "@/lib/table/queries";
import { callWaiter, placeOrder, requestBill } from "./actions";

export const metadata: Metadata = {
  title: "Tu mesa",
  // El token del QR va en la URL: que no se indexe ni se filtre en el Referer.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function TablePage({ params }: PageProps<"/mesa/[token]">) {
  const { token } = await params;
  const state = await getTableState(token);

  if (!state) {
    return <InvalidTable title="Este QR no es válido" text="Pedile al mozo que te acerque el código de tu mesa." />;
  }

  return <TableApp token={token} initialState={state} actions={{ placeOrder, callWaiter, requestBill }} />;
}
