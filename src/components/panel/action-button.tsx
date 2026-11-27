"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type ActionResult = { ok: boolean; message: string };

type Props = {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  /** Si se indica, pide una segunda confirmación en línea (sin diálogos del navegador). */
  confirm?: string;
  /** Texto accesible cuando el botón solo muestra un icono o un número. */
  ariaLabel?: string;
};

export function ActionButton({ action, children, pendingLabel, className = "btn-secondary", confirm, ariaLabel }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const execute = () => {
    setConfirming(false);
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.message);
        router.refresh();
      } catch {
        setError("Se perdió la conexión. Probá de nuevo.");
      }
    });
  };

  if (confirming && confirm) {
    return (
      <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label="Confirmación">
        <span className="text-sm">{confirm}</span>
        <button type="button" className="btn-danger px-3 py-1" onClick={execute}>
          Sí
        </button>
        <button type="button" className="btn-secondary px-3 py-1" onClick={() => setConfirming(false)}>
          No
        </button>
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={className}
        disabled={pending}
        aria-label={ariaLabel}
        onClick={() => (confirm ? setConfirming(true) : execute())}
      >
        {pending ? (pendingLabel ?? "…") : children}
      </button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
