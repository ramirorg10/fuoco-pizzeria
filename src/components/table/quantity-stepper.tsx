"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";

type Props = {
  name: string;
  quantity: number;
  max: number;
  onAdd: () => void;
  onRemove: () => void;
  disabled?: boolean;
};

const STEP_BUTTON =
  "flex h-9 w-9 items-center justify-center rounded-full transition duration-150 disabled:cursor-not-allowed disabled:opacity-40 motion-safe:active:scale-90";

export function QuantityStepper({ name, quantity, max, onAdd, onRemove, disabled }: Props) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1 shadow-soft"
      role="group"
      aria-label={`Cantidad de ${name}`}
    >
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className={`${STEP_BUTTON} bg-surface-2 text-foreground hover:bg-accent-soft hover:text-accent-ink`}
        aria-label={`Restar ${name}`}
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className="tabular min-w-7 text-center text-base font-bold" aria-live="polite">
        <span key={quantity} className="inline-block motion-safe:animate-pop">
          {quantity}
        </span>
      </span>
      <button
        type="button"
        onClick={onAdd}
        disabled={disabled || quantity >= max}
        className={`${STEP_BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover`}
        aria-label={`Sumar ${name}`}
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
