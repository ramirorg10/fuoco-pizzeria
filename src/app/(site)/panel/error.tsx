"use client";

import { StatusIcon, StatusScreen } from "@/components/brand/status-screen";
import { AlertIcon, RefreshIcon } from "@/components/icons";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <StatusScreen
      role="alert"
      headingLevel={2}
      title="No pudimos cargar el panel"
      visual={
        <StatusIcon>
          <AlertIcon className="h-7 w-7" />
        </StatusIcon>
      }
      actions={
        <button type="button" className="btn-primary" onClick={reset}>
          <RefreshIcon className="h-4 w-4" />
          Reintentar
        </button>
      }
    >
      <p className="text-sm">Puede ser un corte de conexión con la base de datos. Probá de nuevo.</p>
    </StatusScreen>
  );
}
