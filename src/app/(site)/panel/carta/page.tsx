import type { Metadata } from "next";
import Link from "next/link";

import { CheckIcon, EditIcon, EyeIcon, EyeOffIcon, PlusIcon } from "@/components/icons";
import { ActionButton } from "@/components/panel/action-button";
import { ProductArt } from "@/components/table/product-art";
import { ProductPhoto } from "@/components/table/product-photo";
import { productImage } from "@/lib/menu/product-images";
import { formatPrice } from "@/lib/money";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/menu/types";
import { listProducts } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { adjustStock, setProductActive } from "../actions";

export const metadata: Metadata = { title: "Carta y stock" };

const LOW_STOCK = 3;
/** Unidades a partir de las que la barra de stock se ve llena. */
const FULL_STOCK = 30;

const FLASH: Record<string, string> = {
  creado: "Producto creado.",
  editado: "Cambios guardados.",
};

export default async function MenuAdminPage({ searchParams }: PageProps<"/panel/carta">) {
  await requireAdmin();
  const [products, params] = await Promise.all([listProducts(), searchParams]);
  const flash = typeof params.ok === "string" ? FLASH[params.ok] : undefined;
  const categories: ProductCategory[] = ["pizza", "bebida"];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Administración</p>
          <h1 className="display mt-1 text-4xl font-semibold">Carta y stock</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            El cliente nunca ve cuántas unidades quedan: solo ve «Sin stock» cuando llega a 0.
          </p>
        </div>
        <Link href="/panel/carta/nuevo" className="btn-primary">
          <PlusIcon className="h-4 w-4" />
          Nuevo producto
        </Link>
      </div>

      {flash && (
        <p role="status" className="flex items-center gap-2 rounded-2xl border border-basil/30 bg-basil-soft px-4 py-3 text-sm font-medium text-basil">
          <CheckIcon className="h-4 w-4" />
          {flash}
        </p>
      )}

      {categories.map((category) => {
        const items = products.filter((p) => p.category === category);
        return (
          <section key={category} aria-labelledby={`cat-${category}`} className="space-y-3">
            <h2 id={`cat-${category}`} className="display flex items-center gap-3 text-2xl font-semibold">
              <ProductArt category={category} className="h-8 w-8 rounded-lg" />
              {CATEGORY_LABELS[category]}
              <span className="tabular font-sans text-sm font-medium text-muted">{items.length}</span>
            </h2>
            {items.length === 0 ? (
              <p className="card border-dashed p-5 text-muted shadow-none">No hay productos en esta categoría.</p>
            ) : (
              <ul className="card divide-y divide-border overflow-hidden">
                {items.map((product) => {
                  const soldOut = product.stock === 0;
                  const low = product.stock !== null && product.stock > 0 && product.stock <= LOW_STOCK;
                  const level = product.stock === null ? 0 : Math.min(product.stock / FULL_STOCK, 1);
                  const image = productImage(product.name);
                  return (
                    <li
                      key={product.id}
                      className={`flex flex-wrap items-center gap-x-6 gap-y-3 p-4 transition-colors hover:bg-surface-2/50 ${
                        product.is_active ? "" : "bg-surface-2/40"
                      }`}
                    >
                      <div className={`flex min-w-0 flex-1 basis-56 items-center gap-3 ${product.is_active ? "" : "opacity-60"}`}>
                        {image ? (
                          <ProductPhoto
                            image={image}
                            sizes="48px"
                            decorative
                            muted={!product.is_active || soldOut}
                            className="h-12 w-12 shrink-0 rounded-xl"
                          />
                        ) : (
                          <ProductArt category={product.category} muted={!product.is_active} className="h-12 w-12 rounded-xl" />
                        )}
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 font-semibold">
                            <span className="truncate">{product.name}</span>
                            {!product.is_active && <span className="chip bg-surface-2 font-medium text-muted ring-1 ring-border">oculto</span>}
                          </p>
                          <p className="tabular text-sm text-muted">{formatPrice(product.price_cents)}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="w-32">
                          <p
                            className={`tabular text-sm font-semibold ${soldOut || low ? "text-danger" : product.stock === null ? "text-muted" : "text-basil"}`}
                            aria-label={`Stock de ${product.name}`}
                          >
                            {product.stock === null ? "Sin control" : soldOut ? "Agotado (0)" : `${product.stock} u.${low ? " · bajo" : ""}`}
                          </p>
                          {product.stock !== null && (
                            <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2 ring-1 ring-border">
                              <span
                                className={`block h-full rounded-full transition-[width] duration-500 ${soldOut || low ? "bg-danger" : "bg-basil"}`}
                                style={{ width: `${Math.max(level * 100, soldOut ? 0 : 6)}%` }}
                              />
                            </span>
                          )}
                        </div>
                        {product.stock !== null && (
                          <div className="flex items-start gap-1">
                            <ActionButton
                              action={adjustStock.bind(null, product.id, -1)}
                              className="btn-secondary btn-sm tabular"
                              ariaLabel={`Restar 1 a ${product.name}`}
                            >
                              −1
                            </ActionButton>
                            <ActionButton
                              action={adjustStock.bind(null, product.id, 1)}
                              className="btn-secondary btn-sm tabular"
                              ariaLabel={`Sumar 1 a ${product.name}`}
                            >
                              +1
                            </ActionButton>
                            <ActionButton
                              action={adjustStock.bind(null, product.id, 10)}
                              className="btn-secondary btn-sm tabular"
                              ariaLabel={`Sumar 10 a ${product.name}`}
                            >
                              +10
                            </ActionButton>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <ActionButton action={setProductActive.bind(null, product.id, !product.is_active)} className="btn-ghost btn-sm">
                          {product.is_active ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                          {product.is_active ? "Ocultar" : "Mostrar"}
                        </ActionButton>
                        <Link href={`/panel/carta/${product.id}`} className="btn-ghost btn-sm" aria-label={`Editar ${product.name}`}>
                          <EditIcon className="h-4 w-4" />
                          Editar
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
