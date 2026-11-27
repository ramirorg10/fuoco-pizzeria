"use client";

import { useEffect, useRef } from "react";

import { BellIcon, CheckIcon, ReceiptIcon } from "@/components/icons";
import { formatPrice } from "@/lib/money";
import type { TableState } from "@/lib/menu/types";

export type ServiceActionsProps = {
  session: TableState["session"];
  pending: boolean;
  /** Confirmación de «Pedir la cuenta» abierta. Vive en TableApp: un solo estado para la barra y «Mi mesa». */
  confirmingBill: boolean;
  onConfirmingBillChange: (confirming: boolean) => void;
  onCallWaiter: () => void;
  onRequestBill: () => void;
};

type Props = ServiceActionsProps & {
  /** `compact`: barra fija de la carta. `large`: botones grandes de «Mi mesa». */
  variant: "compact" | "large";
};

const COMPACT =
  "inline-flex min-h-10 min-w-0 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition duration-150 select-none disabled:cursor-not-allowed motion-safe:active:scale-[0.98]";

/**
 * «Llamar al mozo» y «Pedir la cuenta» (con confirmación en línea y el total).
 * La misma lógica se usa en la barra rápida de la carta y en «Mi mesa».
 */
export function ServiceActions({
  variant,
  session,
  pending,
  confirmingBill,
  onConfirmingBillChange,
  onCallWaiter,
  onRequestBill,
}: Props) {
  const billButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  const total = session?.totalCents ?? 0;
  const waiterCalled = Boolean(session?.waiterCalled);
  const billRequested = session?.status === "bill_requested";
  const showConfirm = confirmingBill && !billRequested;

  // Foco: al abrir la confirmación va a «Todavía no»; al cancelarla vuelve a «Pedir la cuenta».
  useEffect(() => {
    if (showConfirm) {
      cancelButton.current?.focus();
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      billButton.current?.focus();
    }
  }, [showConfirm]);

  const cancel = () => {
    restoreFocus.current = true;
    onConfirmingBillChange(false);
  };

  const confirmation = showConfirm && (
    <div
      role="group"
      aria-label="Confirmar pedido de cuenta"
      className={`rounded-2xl border border-accent/30 bg-accent-soft motion-safe:animate-rise ${variant === "large" ? "mt-4 p-4" : "mt-2 p-3"}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") cancel();
      }}
    >
      <p className={`text-sm ${variant === "large" ? "mb-3" : "mb-2.5"}`}>
        ¿Pedimos la cuenta por <strong className="tabular">{formatPrice(total)}</strong>? Después no vas a poder sumar
        pedidos.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={variant === "large" ? "btn-primary" : "btn-primary btn-sm min-h-9"}
          disabled={pending}
          onClick={() => {
            onConfirmingBillChange(false);
            onRequestBill();
          }}
        >
          Sí, pedir la cuenta
        </button>
        <button
          ref={cancelButton}
          type="button"
          className={variant === "large" ? "btn-secondary" : "btn-secondary btn-sm min-h-9"}
          onClick={cancel}
        >
          Todavía no
        </button>
      </div>
    </div>
  );

  if (variant === "large") {
    return (
      <>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            className="btn-secondary min-h-14 rounded-2xl text-base"
            onClick={onCallWaiter}
            disabled={pending || waiterCalled}
          >
            <BellIcon className={`h-5 w-5 ${waiterCalled ? "text-amber" : "text-accent"}`} />
            {waiterCalled ? "Mozo en camino" : "Llamar al mozo"}
          </button>

          {!billRequested && !showConfirm && (
            <button
              ref={billButton}
              type="button"
              className="btn-primary min-h-14 rounded-2xl text-base"
              onClick={() => onConfirmingBillChange(true)}
              disabled={pending || total === 0}
              title={total === 0 ? "Todavía no hay consumos" : undefined}
            >
              <ReceiptIcon className="h-5 w-5" />
              Pedir la cuenta
            </button>
          )}
        </div>
        {confirmation}
      </>
    );
  }

  return (
    <div>
      <div role="group" aria-label="Servicio de la mesa" className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${COMPACT} border ${
            waiterCalled
              ? "border-amber/40 bg-amber-soft text-amber"
              : "border-border-strong bg-surface text-foreground hover:border-accent/50 hover:bg-accent-soft disabled:opacity-55"
          }`}
          onClick={onCallWaiter}
          disabled={pending || waiterCalled}
        >
          <BellIcon className={`h-4 w-4 shrink-0 ${waiterCalled ? "motion-safe:animate-pulse" : "text-accent"}`} />
          <span className="truncate">{waiterCalled ? "Mozo en camino" : "Llamar al mozo"}</span>
        </button>

        {billRequested ? (
          <button type="button" disabled className={`${COMPACT} border border-basil/40 bg-basil-soft text-basil`}>
            <CheckIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">Cuenta pedida</span>
          </button>
        ) : (
          <button
            ref={billButton}
            type="button"
            className={`${COMPACT} bg-accent text-accent-contrast shadow-[0_6px_16px_-8px_rgb(194_52_27/0.7)] hover:bg-accent-hover disabled:opacity-55 disabled:shadow-none`}
            onClick={() => onConfirmingBillChange(true)}
            disabled={pending || total === 0 || showConfirm}
            aria-expanded={showConfirm}
            title={total === 0 ? "Todavía no hay consumos" : undefined}
          >
            <ReceiptIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">Pedir la cuenta</span>
          </button>
        )}
      </div>
      {confirmation}
    </div>
  );
}
