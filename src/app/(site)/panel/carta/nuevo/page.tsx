import type { Metadata } from "next";

import { ProductForm } from "@/components/panel/product-form";
import { requireAdmin } from "@/lib/staff/session";
import { createProduct } from "../../actions";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="font-serif text-3xl font-semibold">Nuevo producto</h1>
      <ProductForm
        action={createProduct}
        submitLabel="Crear producto"
        defaults={{ name: "", description: "", category: "pizza", price: "", stock: "", position: "0", is_active: true }}
      />
    </div>
  );
}
