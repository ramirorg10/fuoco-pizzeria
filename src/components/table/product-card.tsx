"use client";

import { PlusIcon } from "@/components/icons";
import { productImage } from "@/lib/menu/product-images";
import { formatPrice } from "@/lib/money";
import type { MenuProduct } from "@/lib/menu/types";
import { MAX_QUANTITY_PER_PRODUCT } from "@/lib/table/cart";
import { DietaryChips } from "./dietary-chips";
import { ProductArt } from "./product-art";
import { ProductPhoto } from "./product-photo";
import { QuantityStepper } from "./quantity-stepper";

type Props = {
  product: MenuProduct;
  quantity: number;
  canOrder: boolean;
  onAdd: () => void;
  onRemove: () => void;
  /** Las dos primeras tarjetas cargan la foto sin esperar al scroll. */
  eager?: boolean;
};

/** Ancho real de la foto: 1 columna en el celular, 2 desde `sm` dentro de `max-w-2xl`. */
const PHOTO_SIZES = "(min-width: 640px) 320px, calc(100vw - 32px)";

export function ProductCard({ product, quantity, canOrder, onAdd, onRemove, eager = false }: Props) {
  const soldOut = !product.available;
  const inCart = quantity > 0;
  const image = productImage(product.name);

  const soldOutChip = soldOut && (
    <span className="chip shrink-0 border border-border-strong bg-surface-2 text-muted">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-muted" />
      Sin stock
    </span>
  );

  const action = !soldOut && canOrder && (
    <div className="shrink-0">
      {inCart ? (
        <QuantityStepper name={product.name} quantity={quantity} max={MAX_QUANTITY_PER_PRODUCT} onAdd={onAdd} onRemove={onRemove} />
      ) : (
        <button
          type="button"
          onClick={onAdd}
          aria-label={`Agregar ${product.name}`}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-contrast shadow-glow transition duration-150 hover:bg-accent-hover motion-safe:hover:scale-105 motion-safe:active:scale-95"
        >
          <PlusIcon className="h-5 w-5" />
        </button>
      )}
    </div>
  );

  const details = (
    <>
      <div className="flex items-start justify-between gap-2">
        <h3 className={`display text-lg leading-tight font-semibold ${soldOut ? "text-muted" : ""}`}>{product.name}</h3>
        {!image && soldOutChip}
      </div>
      {product.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{product.description}</p>}
      <DietaryChips dietary={product.dietary} allergens={product.allergens} />
      <div className="mt-auto flex items-end justify-between gap-2 pt-3">
        <p className={`tabular text-lg font-bold ${soldOut ? "text-muted line-through decoration-1" : ""}`}>
          {formatPrice(product.priceCents)}
        </p>
        {action}
      </div>
    </>
  );

  const cardState = `${soldOut ? "bg-surface/60 shadow-none" : "card-hover"} ${inCart ? "border-accent/40 ring-1 ring-accent/20" : ""}`;

  if (image) {
    return (
      <li aria-label={product.name} className={`card relative flex flex-col overflow-hidden transition duration-200 ${cardState}`}>
        <div className="relative">
          <ProductPhoto image={image} sizes={PHOTO_SIZES} eager={eager} muted={soldOut} className="aspect-[16/10] w-full" />
          {soldOut && <div className="absolute top-3 left-3">{soldOutChip}</div>}
          {inCart && (
            <span
              aria-hidden="true"
              className="tabular absolute top-3 right-3 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-contrast shadow-glow"
            >
              <span key={quantity} className="inline-block motion-safe:animate-pop">
                {quantity}
              </span>
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-4">{details}</div>
      </li>
    );
  }

  return (
    <li aria-label={product.name} className={`card relative flex gap-4 p-3 transition duration-200 sm:p-4 ${cardState}`}>
      <ProductArt category={product.category} muted={soldOut} className={`h-20 w-20 sm:h-24 sm:w-24 ${soldOut ? "opacity-60" : ""}`} />
      <div className="flex min-w-0 flex-1 flex-col">{details}</div>
    </li>
  );
}
