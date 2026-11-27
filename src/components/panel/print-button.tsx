"use client";

import { PrinterIcon } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" className="btn-secondary" onClick={() => window.print()}>
      <PrinterIcon className="h-4 w-4" />
      Imprimir QRs
    </button>
  );
}
