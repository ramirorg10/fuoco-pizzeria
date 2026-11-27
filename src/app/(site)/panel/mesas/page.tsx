import type { Metadata } from "next";
import QRCode from "qrcode";

import { Logo } from "@/components/brand/logo";
import { EyeIcon, EyeOffIcon, ExternalIcon, QrIcon, RefreshIcon } from "@/components/icons";
import { ActionButton } from "@/components/panel/action-button";
import { PrintButton } from "@/components/panel/print-button";
import { TableForm } from "@/components/panel/table-form";
import { TableSeatsForm } from "@/components/panel/table-seats-form";
import { getSiteUrl } from "@/lib/site-url";
import { listTables } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { createTable, rotateTableToken, setTableActive, updateTableSeats } from "../actions";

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
            <li
              key={table.id}
              className="card relative flex break-inside-avoid flex-col items-center gap-4 overflow-hidden p-5 text-center print:rounded-3xl print:border-2 print:border-black/15 print:bg-white print:text-black print:shadow-none"
            >
              <span aria-hidden="true" className="bg-brand absolute inset-x-0 top-0 h-1.5 print:h-2" />
              <div className={`flex w-full items-center justify-between gap-2 ${table.is_active ? "" : "opacity-60"}`}>
                <Logo markClassName="h-6 w-6" wordClassName="text-lg" />
                <span
                  className={`chip print:hidden ${table.is_active ? "bg-basil-soft text-basil" : "bg-surface-2 text-muted ring-1 ring-border"}`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${table.is_active ? "bg-basil" : "bg-muted"}`} />
                  {table.is_active ? "Habilitada" : "Deshabilitada"}
                </span>
              </div>
              <p className={`display text-4xl font-semibold ${table.is_active ? "" : "opacity-60"}`}>Mesa {table.number}</p>
              <div
                className={`w-44 rounded-2xl bg-white p-3 shadow-soft ring-1 ring-black/5 print:w-52 print:shadow-none ${table.is_active ? "" : "opacity-60"}`}
                role="img"
                aria-label={`Código QR de la mesa ${table.number}`}
                dangerouslySetInnerHTML={{ __html: table.svg }}
              />
              <p className="hidden text-sm font-medium print:block">Escaneá para ver la carta y pedir</p>

              <div className="w-full border-t border-border pt-4 print:hidden">
                <TableSeatsForm
                  action={updateTableSeats.bind(null, table.id)}
                  tableNumber={table.number}
                  seats={table.seats}
                />
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 print:hidden">
                <a href={table.url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                  <ExternalIcon className="h-3.5 w-3.5" />
                  Abrir como cliente
                </a>
                <ActionButton
                  action={rotateTableToken.bind(null, table.id)}
                  className="btn-ghost btn-sm"
                  confirm="¿Invalidar el QR actual?"
                  pendingLabel="Regenerando…"
                >
                  <RefreshIcon className="h-3.5 w-3.5" />
                  Regenerar QR
                </ActionButton>
                <ActionButton
                  action={setTableActive.bind(null, table.id, !table.is_active)}
                  className="btn-ghost btn-sm"
                  confirm={table.is_active ? "¿Deshabilitar la mesa?" : undefined}
                >
                  {table.is_active ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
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
