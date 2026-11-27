import type { Metadata } from "next";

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
    return (
      <section role="alert" className="mx-auto max-w-md space-y-3 py-16 text-center">
        <p className="text-5xl" aria-hidden="true">🔒</p>
        <h1 className="font-serif text-2xl font-semibold">Este QR no es válido</h1>
        <p className="text-muted">Pedile al mozo que te acerque el código de tu mesa.</p>
      </section>
    );
  }

  return <TableApp token={token} initialState={state} actions={{ placeOrder, callWaiter, requestBill }} />;
}
