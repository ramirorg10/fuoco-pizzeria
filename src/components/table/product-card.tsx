"use client";

import { formatPrice } from "@/lib/money";
import type { MenuProduct } from "@/lib/menu/types";
import { MAX_QUANTITY_PER_PRODUCT } from "@/lib/table/cart";
import { QuantityStepper } from "./quantity-stepper";

type Props = {
  product: MenuProduct;
  quantity: number;
  canOrder: boolean;
  onAdd: () => void;
  onRemove: () => void;
};

export function ProductCard({ product, quantity, canOrder, onAdd, onRemove }: Props) {
  const soldOut = !product.available;

  return (
    <li
      className={`card flex items-center gap-4 p-4 ${soldOut ? "opacity-60" : ""}`}
      aria-label={product.name}
    >
      <div
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent-soft text-2xl"
      >
        {product.category === "pizza" ? "🍕" : "🥤"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="font-serif text-lg font-semibold">{product.name}</h3>
          {soldOut && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-stone-700 dark:text-stone-100">
              Sin stock
            </span>
          )}
        </div>
        {product.description && <p className="text-sm text-muted">{product.description}</p>}
        <p className="mt-1 font-semibold">{formatPrice(product.priceCents)}</p>
      </div>
      {!soldOut && canOrder && (
        <div className="shrink-0">
          {quantity === 0 ? (
            <button type="button" onClick={onAdd} className="btn-primary rounded-full" aria-label={`Agregar ${product.name}`}>
              Agregar
            </button>
          ) : (
            <QuantityStepper
              name={product.name}
              quantity={quantity}
              max={MAX_QUANTITY_PER_PRODUCT}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          )}
        </div>
      )}
    </li>
  );
}
