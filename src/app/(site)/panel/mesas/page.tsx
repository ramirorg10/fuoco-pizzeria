import type { Metadata } from "next";
import QRCode from "qrcode";

import { ActionButton } from "@/components/panel/action-button";
import { PrintButton } from "@/components/panel/print-button";
import { TableForm } from "@/components/panel/table-form";
import { getSiteUrl } from "@/lib/site-url";
import { listTables } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { createTable, rotateTableToken, setTableActive } from "../actions";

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Mesas y QR</h1>
          <p className="text-sm text-muted">
            Cada QR abre la carta de su mesa. Si un código se filtra, regeneralo: el anterior deja de funcionar al instante.
          </p>
        </div>
        <PrintButton />
      </div>

      <TableForm action={createTable} suggestedNumber={Math.min(nextNumber, 999)} />

      {withQr.length === 0 ? (
        <p className="card p-4 text-muted">Todavía no hay mesas. Creá la primera arriba.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
          {withQr.map((table) => (
            <li key={table.id} className={`card flex flex-col items-center gap-3 p-5 text-center break-inside-avoid ${table.is_active ? "" : "opacity-60"}`}>
              <p className="font-serif text-2xl font-semibold">Mesa {table.number}</p>
              <div
                className="w-44 rounded-lg bg-white p-2"
                role="img"
                aria-label={`Código QR de la mesa ${table.number}`}
                dangerouslySetInnerHTML={{ __html: table.svg }}
              />
              <p className="text-xs text-muted print:hidden">
                {table.seats} lugares · {table.is_active ? "Habilitada" : "Deshabilitada"}
              </p>
              <p className="hidden text-sm print:block">Escaneá para pedir · Fuoco</p>
              <div className="flex flex-wrap justify-center gap-2 print:hidden">
                <a href={table.url} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1 text-xs">
                  Abrir como cliente
                </a>
                <ActionButton
                  action={rotateTableToken.bind(null, table.id)}
                  className="btn-secondary px-3 py-1 text-xs"
                  confirm="¿Invalidar el QR actual?"
                  pendingLabel="Regenerando…"
                >
                  Regenerar QR
                </ActionButton>
                <ActionButton
                  action={setTableActive.bind(null, table.id, !table.is_active)}
                  className="btn-secondary px-3 py-1 text-xs"
                  confirm={table.is_active ? "¿Deshabilitar la mesa?" : undefined}
                >
                  {table.is_active ? "Deshabilitar" : "Habilitar"}
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
