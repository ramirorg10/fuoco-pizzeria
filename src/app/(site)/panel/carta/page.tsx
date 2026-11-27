import type { Metadata } from "next";
import Link from "next/link";

import { ActionButton } from "@/components/panel/action-button";
import { formatPrice } from "@/lib/money";
import { CATEGORY_LABELS, type ProductCategory } from "@/lib/menu/types";
import { listProducts } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { adjustStock, setProductActive } from "../actions";

export const metadata: Metadata = { title: "Carta y stock" };

const LOW_STOCK = 3;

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-semibold">Carta y stock</h1>
          <p className="text-sm text-muted">
            El cliente nunca ve cuántas unidades quedan: solo ve «Sin stock» cuando llega a 0.
          </p>
        </div>
        <Link href="/panel/carta/nuevo" className="btn-primary">
          + Nuevo producto
        </Link>
      </div>

      {flash && (
        <p role="status" className="rounded-lg border border-success/40 px-4 py-3 text-sm text-success">
          {flash}
        </p>
      )}

      {categories.map((category) => {
        const items = products.filter((p) => p.category === category);
        return (
          <section key={category} aria-labelledby={`cat-${category}`} className="space-y-3">
            <h2 id={`cat-${category}`} className="font-serif text-2xl font-semibold">
              {CATEGORY_LABELS[category]}
            </h2>
            {items.length === 0 ? (
              <p className="card p-4 text-muted">No hay productos en esta categoría.</p>
            ) : (
              <ul className="card divide-y divide-border">
                {items.map((product) => {
                  const soldOut = product.stock === 0;
                  const low = product.stock !== null && product.stock > 0 && product.stock <= LOW_STOCK;
                  return (
                    <li key={product.id} className={`flex flex-wrap items-center gap-4 p-4 ${product.is_active ? "" : "opacity-60"}`}>
                      <div className="min-w-48 flex-1">
                        <p className="font-semibold">
                          {product.name}
                          {!product.is_active && <span className="ml-2 text-xs font-normal text-muted">(oculto)</span>}
                        </p>
                        <p className="text-sm text-muted">{formatPrice(product.price_cents)}</p>
                      </div>

                      <div className="flex items-center gap-3">
                        <p
                          className={`min-w-28 text-sm font-semibold ${soldOut ? "text-danger" : low ? "text-amber-600 dark:text-amber-400" : ""}`}
                          aria-label={`Stock de ${product.name}`}
                        >
                          {product.stock === null ? "Sin control" : soldOut ? "Agotado (0)" : `${product.stock} u.${low ? " · bajo" : ""}`}
                        </p>
                        {product.stock !== null && (
                          <div className="flex items-start gap-1">
                            <ActionButton
                              action={adjustStock.bind(null, product.id, -1)}
                              className="btn-secondary px-3 py-1"
                              ariaLabel={`Restar 1 a ${product.name}`}
                            >
                              −1
                            </ActionButton>
                            <ActionButton
                              action={adjustStock.bind(null, product.id, 1)}
                              className="btn-secondary px-3 py-1"
                              ariaLabel={`Sumar 1 a ${product.name}`}
                            >
                              +1
                            </ActionButton>
                            <ActionButton
                              action={adjustStock.bind(null, product.id, 10)}
                              className="btn-secondary px-3 py-1"
                              ariaLabel={`Sumar 10 a ${product.name}`}
                            >
                              +10
                            </ActionButton>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <ActionButton action={setProductActive.bind(null, product.id, !product.is_active)} className="btn-secondary px-3 py-1">
                          {product.is_active ? "Ocultar" : "Mostrar"}
                        </ActionButton>
                        <Link href={`/panel/carta/${product.id}`} className="btn-secondary px-3 py-1" aria-label={`Editar ${product.name}`}>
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
