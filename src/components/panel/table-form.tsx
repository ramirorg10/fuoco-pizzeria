"use client";

import { useActionState } from "react";

import { FieldError } from "@/components/field-error";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { INITIAL_FORM_STATE, type FormState } from "@/lib/forms";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  suggestedNumber: number;
};

export function TableForm({ action, suggestedNumber }: Props) {
  const [state, formAction] = useActionState(action, INITIAL_FORM_STATE);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="card flex flex-wrap items-end gap-4 p-5 print:hidden" noValidate key={state.message ?? "nuevo"}>
      <div>
        <label htmlFor="number" className="label">
          Número de mesa
        </label>
        <input
          id="number"
          name="number"
          inputMode="numeric"
          className="input w-32"
          defaultValue={state.status === "error" ? state.values?.number : String(suggestedNumber)}
          aria-invalid={Boolean(errors.number)}
          aria-describedby={errors.number ? "number-error" : undefined}
        />
        <FieldError id="number-error" message={errors.number} />
      </div>
      <div>
        <label htmlFor="seats" className="label">
          Lugares
        </label>
        <input
          id="seats"
          name="seats"
          inputMode="numeric"
          className="input w-24"
          defaultValue={state.status === "error" ? state.values?.seats : "4"}
          aria-invalid={Boolean(errors.seats)}
          aria-describedby={errors.seats ? "seats-error" : undefined}
        />
        <FieldError id="seats-error" message={errors.seats} />
      </div>
      <SubmitButton className="btn-primary min-h-11" pendingLabel="Creando…">
        Agregar mesa
      </SubmitButton>
      {state.message && (
        <div className="w-full">
          <FormMessage state={state} />
        </div>
      )}
    </form>
  );
}
