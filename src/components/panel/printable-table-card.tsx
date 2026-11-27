import { Logo } from "@/components/brand/logo";
import { EyeIcon, EyeOffIcon, ExternalIcon, RefreshIcon, TrashIcon } from "@/components/icons";
import { ActionButton } from "@/components/panel/action-button";
import { TableSeatsForm } from "@/components/panel/table-seats-form";
import type { FormState } from "@/lib/forms";

type ActionResult = { ok: boolean; message: string };

export type PrintableTable = {
  id: string;
  number: number;
  seats: number;
  is_active: boolean;
  /** URL que abre el QR. */
  url: string;
  /** SVG del QR (generado en el servidor con `qrcode`). */
  svg: string;
};

type Props = {
  table: PrintableTable;
  actions: {
    updateSeats: (state: FormState, formData: FormData) => Promise<FormState>;
    rotateToken: () => Promise<ActionResult>;
    toggleActive: () => Promise<ActionResult>;
    remove: () => Promise<ActionResult>;
  };
};

/**
 * Tarjeta de una mesa en «Mesas y QR». Al imprimir solo quedan logo, «Mesa N» y el QR.
 * El isotipo va en un solo tono (`currentColor`), sin degradé: así sale siempre en papel.
 */
export function PrintableTableCard({ table, actions }: Props) {
  const dim = table.is_active ? "" : "opacity-60 print:opacity-100";

  return (
    <li
      aria-label={`Mesa ${table.number}`}
      className="card relative flex break-inside-avoid flex-col items-center gap-4 overflow-hidden p-5 text-center print:rounded-3xl print:border-2 print:border-black/15 print:bg-white print:text-black print:shadow-none"
    >
      <span aria-hidden="true" className="bg-brand absolute inset-x-0 top-0 h-1.5 print:hidden" />
      <div className={`flex w-full items-center justify-between gap-2 print:justify-center ${dim}`}>
        <Logo tone="current" markClassName="h-6 w-6 text-accent print:text-[#c2341b]" wordClassName="text-lg" />
        <span className={`chip print:hidden ${table.is_active ? "bg-basil-soft text-basil" : "bg-surface-2 text-muted ring-1 ring-border"}`}>
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${table.is_active ? "bg-basil" : "bg-muted"}`} />
          {table.is_active ? "Habilitada" : "Deshabilitada"}
        </span>
      </div>
      <p className={`display text-4xl font-semibold ${dim}`}>Mesa {table.number}</p>
      <div
        className={`w-44 rounded-2xl bg-white p-3 shadow-soft ring-1 ring-black/5 print:w-52 print:shadow-none ${dim}`}
        role="img"
        aria-label={`Código QR de la mesa ${table.number}`}
        dangerouslySetInnerHTML={{ __html: table.svg }}
      />
      <p className="hidden text-sm font-medium print:block">Escaneá para ver la carta y pedir</p>

      <div className="w-full border-t border-border pt-4 print:hidden">
        <TableSeatsForm action={actions.updateSeats} tableNumber={table.number} seats={table.seats} />
      </div>
      <div className="flex flex-wrap justify-center gap-1.5 print:hidden">
        <a href={table.url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
          <ExternalIcon className="h-3.5 w-3.5" />
          Abrir como cliente
        </a>
        <ActionButton action={actions.rotateToken} className="btn-ghost btn-sm" confirm="¿Invalidar el QR actual?" pendingLabel="Regenerando…">
          <RefreshIcon className="h-3.5 w-3.5" />
          Regenerar QR
        </ActionButton>
        <ActionButton
          action={actions.toggleActive}
          className="btn-ghost btn-sm"
          confirm={table.is_active ? "¿Deshabilitar la mesa?" : undefined}
        >
          {table.is_active ? <EyeOffIcon className="h-3.5 w-3.5" /> : <EyeIcon className="h-3.5 w-3.5" />}
          {table.is_active ? "Deshabilitar" : "Habilitar"}
        </ActionButton>
        <ActionButton
          action={actions.remove}
          className="btn-danger-ghost btn-sm"
          ariaLabel={`Eliminar la Mesa ${table.number}`}
          confirm={`¿Eliminar la Mesa ${table.number}? Se borra su QR y su historial. No se puede deshacer.`}
          pendingLabel="Eliminando…"
        >
          <TrashIcon className="h-3.5 w-3.5" />
          Eliminar
        </ActionButton>
      </div>
    </li>
  );
}
