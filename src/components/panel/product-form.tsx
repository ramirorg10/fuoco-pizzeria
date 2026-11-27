"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FieldError } from "@/components/field-error";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { INITIAL_FORM_STATE, type FormState } from "@/lib/forms";
import { ALLERGENS, ALLERGEN_LABELS, DIETARY_LABELS, DIETARY_TAGS } from "@/lib/menu/dietary";

export type ProductFormDefaults = {
  name: string;
  description: string;
  category: "pizza" | "bebida";
  price: string;
  stock: string;
  position: string;
  is_active: boolean;
  dietary: string[];
  allergens: string[];
};

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  defaults: ProductFormDefaults;
  submitLabel: string;
};

export function ProductForm({ action, defaults, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, INITIAL_FORM_STATE);
  const errors = state.fieldErrors ?? {};
  const value = (field: Exclude<keyof ProductFormDefaults, "is_active" | "dietary" | "allergens">) =>
    state.values?.[field] ?? defaults[field];
  // Tras un error se repinta lo enviado (listas separadas por comas); si no, los valores guardados.
  const checkedList = (field: "dietary" | "allergens") =>
    state.values ? (state.values[field] ?? "").split(",").filter(Boolean) : defaults[field];

  const describedBy = (field: string, hint?: string) =>
    [errors[field] ? `${field}-error` : null, hint].filter(Boolean).join(" ") || undefined;

  return (
    // key: al volver con errores, React resetea el form; rehidratamos con los valores enviados.
    <form action={formAction} className="card space-y-6 p-5 sm:p-8" noValidate key={JSON.stringify(state.values ?? {})}>
      <FormMessage state={state} />

      <div>
        <label htmlFor="name" className="label">
          Nombre
        </label>
        <input id="name" name="name" className="input" maxLength={80} defaultValue={value("name")} aria-invalid={Boolean(errors.name)} aria-describedby={describedBy("name")} />
        <FieldError id="name-error" message={errors.name} />
      </div>

      <div>
        <label htmlFor="description" className="label">
          Descripción
        </label>
        <textarea
          id="description"
          name="description"
          className="input min-h-20"
          maxLength={240}
          defaultValue={value("description")}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={describedBy("description")}
        />
        <FieldError id="description-error" message={errors.description} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="category" className="label">
            Categoría
          </label>
          <select id="category" name="category" className="input" defaultValue={value("category")} aria-invalid={Boolean(errors.category)} aria-describedby={describedBy("category")}>
            <option value="pizza">Pizza</option>
            <option value="bebida">Bebida</option>
          </select>
          <FieldError id="category-error" message={errors.category} />
        </div>

        <div>
          <label htmlFor="price" className="label">
            Precio (ARS)
          </label>
          <input
            id="price"
            name="price"
            className="input"
            inputMode="decimal"
            placeholder="12.500"
            defaultValue={value("price")}
            aria-invalid={Boolean(errors.price)}
            aria-describedby={describedBy("price")}
          />
          <FieldError id="price-error" message={errors.price} />
        </div>

        <div>
          <label htmlFor="stock" className="label">
            Stock
          </label>
          <input
            id="stock"
            name="stock"
            className="input"
            inputMode="numeric"
            placeholder="Vacío = sin control"
            defaultValue={value("stock")}
            aria-invalid={Boolean(errors.stock)}
            aria-describedby={describedBy("stock", "stock-hint")}
          />
          <p id="stock-hint" className="mt-1 text-xs text-muted">
            Dejalo vacío para no controlar stock (por ejemplo, bebidas). En 0 se muestra «Sin stock».
          </p>
          <FieldError id="stock-error" message={errors.stock} />
        </div>

        <div>
          <label htmlFor="position" className="label">
            Orden en la carta
          </label>
          <input
            id="position"
            name="position"
            className="input"
            inputMode="numeric"
            defaultValue={value("position")}
            aria-invalid={Boolean(errors.position)}
            aria-describedby={describedBy("position")}
          />
          <FieldError id="position-error" message={errors.position} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <CheckboxGroup
          name="dietary"
          legend="Etiquetas"
          hint="Las ve el cliente en la carta y las usa el asistente."
          options={DIETARY_TAGS.map((tag) => ({ value: tag, label: DIETARY_LABELS[tag] }))}
          checked={checkedList("dietary")}
          error={errors.dietary}
        />
        <CheckboxGroup
          name="allergens"
          legend="Alérgenos (contiene)"
          hint="Marcá todo lo que lleva, aunque sea en poca cantidad."
          options={ALLERGENS.map((allergen) => ({ value: allergen, label: ALLERGEN_LABELS[allergen] }))}
          checked={checkedList("allergens")}
          error={errors.allergens}
        />
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2/60 p-4">
        <input
          id="is_active"
          type="checkbox"
          name="is_active"
          defaultChecked={state.values ? state.values.is_active === "on" : defaults.is_active}
          aria-describedby="is_active-hint"
          className="mt-0.5 h-5 w-5 cursor-pointer rounded accent-[var(--accent)]"
        />
        <div>
          <label htmlFor="is_active" className="block cursor-pointer text-sm font-semibold">
            Visible en la carta
          </label>
          <p id="is_active-hint" className="text-xs text-muted">
            Si lo ocultás, el cliente no lo ve, pero se conserva con su stock.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-6">
        <SubmitButton pendingLabel="Guardando…">{submitLabel}</SubmitButton>
        <Link href="/panel/carta" className="btn-secondary">
          Cancelar
        </Link>
      </div>
    </form>
  );
}

function CheckboxGroup({
  name,
  legend,
  hint,
  options,
  checked,
  error,
}: {
  name: string;
  legend: string;
  hint: string;
  options: { value: string; label: string }[];
  checked: string[];
  error?: string;
}) {
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  return (
    <fieldset
      className="rounded-2xl border border-border p-4"
      aria-describedby={[hintId, error ? errorId : null].filter(Boolean).join(" ")}
      aria-invalid={Boolean(error) || undefined}
    >
      <legend className="px-1 text-sm font-semibold">{legend}</legend>
      <p id={hintId} className="mb-3 text-xs text-muted">
        {hint}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={name}
              value={option.value}
              defaultChecked={checked.includes(option.value)}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            {option.label}
          </label>
        ))}
      </div>
      <FieldError id={errorId} message={error} />
    </fieldset>
  );
}
