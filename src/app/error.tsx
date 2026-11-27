"use client";

import { useEffect } from "react";

import { StatusIcon, StatusScreen } from "@/components/brand/status-screen";
import { AlertIcon, RefreshIcon } from "@/components/icons";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      standalone
      role="alert"
      title="Algo ha fallado"
      visual={
        <StatusIcon>
          <AlertIcon className="h-7 w-7" />
        </StatusIcon>
      }
      actions={
        <button type="button" onClick={reset} className="btn-primary">
          <RefreshIcon className="h-4 w-4" />
          Reintentar
        </button>
      }
    >
      <p>No es culpa tuya. Probá de nuevo en unos segundos.</p>
    </StatusScreen>
  );
}
