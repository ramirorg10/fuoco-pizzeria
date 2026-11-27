import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProductForm } from "@/components/panel/product-form";
import { uuidSchema } from "@/lib/menu/product-schema";
import { getProduct } from "@/lib/staff/queries";
import { requireAdmin } from "@/lib/staff/session";
import { updateProduct } from "../../actions";

export const metadata: Metadata = { title: "Editar producto" };

/** 1250000 centavos → "12500" (o "12500,50"), en el formato que acepta el formulario. */
function centsToInput(cents: number) {
  const pesos = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(pesos) : `${pesos},${String(rest).padStart(2, "0")}`;
}

export default async function EditProductPage({ params }: PageProps<"/panel/carta/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const product = await getProduct(id);
  if (!product) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-serif text-3xl font-semibold">Editar {product.name}</h1>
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
        }}
      />
    </div>
  );
}
