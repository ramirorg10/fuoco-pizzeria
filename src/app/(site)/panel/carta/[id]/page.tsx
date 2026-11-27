import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductForm } from "@/components/panel/product-form";
import { uuidSchema } from "@/lib/menu/product-schema";
import { centsToInput } from "@/lib/money";
import { getProduct } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { updateProduct } from "../../actions";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: PageProps<"/panel/carta/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const product = await getProduct(id);
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/panel/carta" className="btn-ghost btn-sm -ml-3 text-muted">
        ← Volver a la carta
      </Link>
      <h1 className="display text-4xl font-semibold">Editar {product.name}</h1>
      <ProductForm
        action={updateProduct.bind(null, product.id)}
        submitLabel="Guardar cambios"
        defaults={{
          name: product.name,
          description: product.description,
          category: product.category,
          price: centsToInput(product.price_cents),
          stock: product.stock === null ? "" : String(product.stock),
          position: String(product.position),
          is_active: product.is_active,
          dietary: product.dietary,
          allergens: product.allergens,
        }}
      />
    </div>
  );
}
