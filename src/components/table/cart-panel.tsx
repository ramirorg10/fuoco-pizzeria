"use client";

import { useId, useState } from "react";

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

export function CartPanel({ lines, totalCents, pending, onAdd, onRemove, onSubmit }: Props) {
  const [notes, setNotes] = useState("");
  const notesId = useId();

  if (lines.length === 0) return null;

  return (
    <section aria-labelledby="cart-title" className="card space-y-4 border-accent/40 p-4">
      <h2 id="cart-title" className="font-serif text-xl font-semibold">
        Tu pedido
      </h2>
      <ul className="divide-y divide-border">
        {lines.map((line) => (
          <li key={line.productId} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium">{line.name}</p>
              <p className="text-sm text-muted">{formatPrice(line.subtotalCents)}</p>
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
        <label htmlFor={notesId} className="label">
          Aclaraciones para la cocina <span className="font-normal text-muted">(opcional)</span>
        </label>
        <textarea
          id={notesId}
          className="input min-h-16"
          maxLength={280}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Ej.: una sin aceitunas"
          disabled={pending}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg">
          Total <strong className="tabular-nums">{formatPrice(totalCents)}</strong>
        </p>
        <button
          type="button"
          className="btn-primary px-6 py-3 text-base"
          disabled={pending}
          onClick={() => {
            onSubmit(notes);
          }}
        >
          {pending ? "Enviando…" : "Enviar pedido"}
        </button>
      </div>
    </section>
  );
}
