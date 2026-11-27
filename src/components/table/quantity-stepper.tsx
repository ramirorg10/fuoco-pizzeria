"use client";

type Props = {
  name: string;
  quantity: number;
  max: number;
  onAdd: () => void;
  onRemove: () => void;
  disabled?: boolean;
};

export function QuantityStepper({ name, quantity, max, onAdd, onRemove, disabled }: Props) {
  return (
    <div className="inline-flex items-center rounded-full border border-border bg-surface" role="group" aria-label={`Cantidad de ${name}`}>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold hover:bg-accent-soft disabled:opacity-50"
        aria-label={`Restar ${name}`}
      >
        −
      </button>
      <span className="min-w-6 text-center font-semibold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        onClick={onAdd}
        disabled={disabled || quantity >= max}
        className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold hover:bg-accent-soft disabled:opacity-50"
        aria-label={`Sumar ${name}`}
      >
        +
      </button>
    </div>
  );
}
