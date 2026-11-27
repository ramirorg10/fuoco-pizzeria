"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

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
  const mainRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  // Gestión del foco: al pedir confirmación va a "No"; al cerrarla vuelve al botón.
  // Si la acción está en curso el botón está deshabilitado: el foco vuelve cuando termina.
  useEffect(() => {
    if (confirming) {
      cancelRef.current?.focus();
    } else if (restoreFocus.current && !pending) {
      restoreFocus.current = false;
      mainRef.current?.focus();
    }
  }, [confirming, pending]);

  const closeConfirm = () => {
    restoreFocus.current = true;
    setConfirming(false);
  };

  const execute = () => {
    if (confirming) closeConfirm();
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
      <span
        className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-surface-2 py-1 pr-1 pl-3 motion-safe:animate-rise"
        role="group"
        aria-label="Confirmación"
        onKeyDown={(event) => {
          if (event.key === "Escape") closeConfirm();
        }}
      >
        <span className="text-sm font-medium">{confirm}</span>
        <button type="button" className="btn-danger btn-sm" onClick={execute}>
          Sí
        </button>
        <button ref={cancelRef} type="button" className="btn-secondary btn-sm" onClick={closeConfirm}>
          No
        </button>
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        ref={mainRef}
        type="button"
        className={className}
        disabled={pending}
        aria-label={ariaLabel}
        onClick={() => (confirm ? setConfirming(true) : execute())}
      >
        {pending ? (pendingLabel ?? "…") : children}
      </button>
      {error && (
        <span role="alert" className="text-xs font-medium text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
