"use client";

import { useId, useState } from "react";

import { ArrowRightIcon, NoteIcon } from "@/components/icons";
import { formatPrice } from "@/lib/money";
import { MAX_QUANTITY_PER_PRODUCT, type CartLine } from "@/lib/table/cart";
import { QuantityStepper } from "./quantity-stepper";

type Props = {
  lines: CartLine[];
  totalCents: number;
  pending: boolean;
  onAdd: (productId: string) => void;
  onRemove: (productId: string) => void;
  onSubmit: (notes: string) => void;
};

/** Hoja del pedido: lo que se va a mandar a la cocina, con notas y total. */
export function CartPanel({ lines, totalCents, pending, onAdd, onRemove, onSubmit }: Props) {
  const [notes, setNotes] = useState("");
  const notesId = useId();

  if (lines.length === 0) return null;

  return (
    <section
      aria-labelledby="cart-title"
      className="relative overflow-hidden rounded-3xl border border-border bg-surface shadow-lift motion-safe:animate-rise"
    >
      <div aria-hidden="true" className="bg-brand h-1.5" />
      <div className="space-y-5 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="cart-title" className="display text-2xl font-semibold">
            Tu pedido
          </h2>
          <p className="text-sm text-muted">Revisalo antes de enviarlo</p>
        </div>
        <ul className="divide-y divide-border">
          {lines.map((line) => (
            <li key={line.productId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{line.name}</p>
                <p className="tabular text-sm text-muted">{formatPrice(line.subtotalCents)}</p>
              </div>
              <QuantityStepper
                name={line.name}
                quantity={line.quantity}
                max={MAX_QUANTITY_PER_PRODUCT}
                disabled={pending}
                onAdd={() => onAdd(line.productId)}
                onRemove={() => onRemove(line.productId)}
              />
            </li>
          ))}
        </ul>
        <div>
          <label htmlFor={notesId} className="label flex items-center gap-1.5">
            <NoteIcon className="h-4 w-4 text-muted" />
            Aclaraciones para la cocina <span className="font-normal text-muted">(opcional)</span>
          </label>
          <textarea
            id={notesId}
            className="input min-h-20 resize-y"
            maxLength={280}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Ej.: una sin aceitunas"
            disabled={pending}
          />
          <p className="tabular mt-1 text-right text-xs text-muted" aria-hidden="true">
            {notes.length}/280
          </p>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-baseline justify-between gap-3 sm:block">
            <span className="text-sm font-medium text-muted sm:block">Total</span>{" "}
            <strong className="display tabular text-3xl font-semibold">{formatPrice(totalCents)}</strong>
          </p>
          <button
            type="button"
            className="btn-primary min-h-12 px-6 text-base"
            disabled={pending}
            onClick={() => {
              onSubmit(notes);
            }}
          >
            {pending ? "Enviando…" : "Enviar pedido"}
            {!pending && <ArrowRightIcon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </section>
  );
}
