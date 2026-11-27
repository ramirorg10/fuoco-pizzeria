"use client";

import { useActionState, useId, useState } from "react";

import { FieldError } from "@/components/field-error";
import { FormMessage } from "@/components/form-message";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";
import { INITIAL_FORM_STATE, type FormState } from "@/lib/forms";
import { SEATS_MAX, SEATS_MIN } from "@/lib/menu/product-schema";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  tableNumber: number;
  seats: number;
};

const STEP =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-foreground transition hover:bg-accent-soft hover:text-accent-ink disabled:cursor-not-allowed disabled:opacity-40 motion-safe:active:scale-90";

/** Editor de los lugares de una mesa: stepper −/+ con el número y botón para guardar. */
export function TableSeatsForm({ action, tableNumber, seats }: Props) {
  const [state, formAction] = useActionState(action, INITIAL_FORM_STATE);
  const [value, setValue] = useState(String(seats));
  // Si los lugares cambian en el servidor (otra pestaña, otro admin), el control se pone al día.
  const [syncedSeats, setSyncedSeats] = useState(seats);
  if (seats !== syncedSeats) {
    setSyncedSeats(seats);
    setValue(String(seats));
  }
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const error = state.fieldErrors?.seats;

  const current = /^\d+$/.test(value.trim()) ? Number(value.trim()) : seats;
  const step = (delta: number) => setValue(String(Math.min(SEATS_MAX, Math.max(SEATS_MIN, current + delta))));

  return (
    <form action={formAction} noValidate className="w-full space-y-2 text-left print:hidden">
      <label htmlFor={inputId} className="text-xs font-semibold text-muted">
        Lugares<span className="sr-only"> de la Mesa {tableNumber}</span>
      </label>
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-xl border border-border-strong bg-surface p-0.5 transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/20">
          <button
            type="button"
            className={STEP}
            onClick={() => step(-1)}
            disabled={current <= SEATS_MIN}
            aria-label={`Restar un lugar a la Mesa ${tableNumber}`}
          >
            <MinusIcon className="h-4 w-4" />
          </button>
          <input
            id={inputId}
            name="seats"
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="tabular w-10 bg-transparent text-center text-base font-bold focus:outline-none aria-[invalid=true]:text-danger"
          />
          <button
            type="button"
            className={STEP}
            onClick={() => step(1)}
            disabled={current >= SEATS_MAX}
            aria-label={`Sumar un lugar a la Mesa ${tableNumber}`}
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
        <SubmitButton className="btn-primary btn-sm min-h-9 flex-1" pendingLabel="Guardando…">
          Guardar
        </SubmitButton>
      </div>
      <FieldError id={errorId} message={error} />
      <FormMessage state={state} />
    </form>
  );
}
