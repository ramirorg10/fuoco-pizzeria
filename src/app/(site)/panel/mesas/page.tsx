import type { Metadata } from "next";
import QRCode from "qrcode";

import { QrIcon } from "@/components/icons";
import { PrintButton } from "@/components/panel/print-button";
import { TableForm } from "@/components/panel/table-form";
import { PrintableTableCard } from "@/components/panel/printable-table-card";
import { getSiteUrl } from "@/lib/site-url";
import { listTables } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { createTable, deleteTable, rotateTableToken, setTableActive, updateTableSeats } from "../actions";

export const metadata: Metadata = { title: "Mesas y QR" };

export default async function TablesAdminPage() {
  await requireAdmin();
  const [tables, siteUrl] = await Promise.all([listTables(), getSiteUrl()]);

  const withQr = await Promise.all(
    tables.map(async (table) => {
      const url = `${siteUrl}/mesa/${table.token}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } });
      return { ...table, url, svg };
    }),
  );
  const nextNumber = tables.reduce((max, t) => Math.max(max, t.number), 0) + 1;

  return (
    <div className="space-y-8 print:space-y-0">
      <div className="flex flex-wrap items-end justify-between gap-4 print:hidden">
        <div>
          <p className="eyebrow">Administración</p>
          <h1 className="display mt-1 text-4xl font-semibold">Mesas y QR</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Cada QR abre la carta de su mesa. Si un código se filtra, regeneralo: el anterior deja de funcionar al instante.
          </p>
        </div>
        <PrintButton />
      </div>

      <TableForm action={createTable} suggestedNumber={Math.min(nextNumber, 999)} />

      {withQr.length === 0 ? (
        <p className="card flex items-center gap-3 border-dashed p-5 text-muted shadow-none">
          <QrIcon className="h-5 w-5" />
          Todavía no hay mesas. Creá la primera arriba.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-6">
          {withQr.map((table) => (
            <PrintableTableCard
              key={table.id}
              table={table}
              actions={{
                updateSeats: updateTableSeats.bind(null, table.id),
                rotateToken: rotateTableToken.bind(null, table.id),
                toggleActive: setTableActive.bind(null, table.id, !table.is_active),
                remove: deleteTable.bind(null, table.id),
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
