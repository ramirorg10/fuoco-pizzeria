import { z } from "zod";

import { parsePriceToCents } from "@/lib/money";

const optionalInt = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      if (!/^\d+$/.test(value)) {
        ctx.addIssue({ code: "custom", message: `${label} tiene que ser un número entero` });
        return z.NEVER;
      }
      const number = Number(value);
      if (number < min || number > max) {
        ctx.addIssue({ code: "custom", message: `${label} tiene que estar entre ${min} y ${max}` });
        return z.NEVER;
      }
      return number;
    });

export const productFormSchema = z.object({
  name: z.string().trim().min(1, { message: "El nombre es obligatorio" }).max(80, { message: "Máximo 80 caracteres" }),
  description: z.string().trim().max(240, { message: "Máximo 240 caracteres" }),
  category: z.enum(["pizza", "bebida"], { message: "Elegí una categoría" }),
  price: z.string().transform((value, ctx) => {
    const cents = parsePriceToCents(value);
    if (cents === null || cents <= 0 || cents > 100000000) {
      ctx.addIssue({ code: "custom", message: "Ingresá un precio válido, por ejemplo 12.500" });
      return z.NEVER;
    }
    return cents;
  }),
  stock: optionalInt("El stock", 0, 100000),
  position: optionalInt("El orden", 0, 999).transform((value) => value ?? 0),
  is_active: z.boolean(),
});

export type ProductFormValues = z.output<typeof productFormSchema>;

export const PRODUCT_FIELDS = ["name", "description", "category", "price", "stock", "position"] as const;

/** Lee el formulario de producto (los checkboxes ausentes son `false`). */
export function readProductForm(formData: FormData) {
  const raw: Record<string, string> = {};
  for (const field of PRODUCT_FIELDS) {
    const value = formData.get(field);
    raw[field] = typeof value === "string" ? value : "";
  }
  const isActive = formData.get("is_active") === "on";
  raw.is_active = isActive ? "on" : "";
  return { raw, input: { ...raw, is_active: isActive } };
}

/** Rango de lugares por mesa (igual que el `check` de `dining_tables.seats`). */
export const SEATS_MIN = 1;
export const SEATS_MAX = 30;

export const tableFormSchema = z.object({
  number: optionalInt("El número", 1, 999).transform((value, ctx) => {
    if (value === null) {
      ctx.addIssue({ code: "custom", message: "El número es obligatorio" });
      return z.NEVER;
    }
    return value;
  }),
  seats: optionalInt("Los lugares", SEATS_MIN, SEATS_MAX).transform((value) => value ?? 4),
});

/** Edición de los lugares de una mesa existente: id de la mesa y lugares obligatorios. */
export const tableSeatsSchema = z.object({
  tableId: z.uuid({ message: "Mesa no válida" }),
  seats: optionalInt("Los lugares", SEATS_MIN, SEATS_MAX).transform((value, ctx) => {
    if (value === null) {
      ctx.addIssue({ code: "custom", message: "Indicá cuántos lugares tiene la mesa" });
      return z.NEVER;
    }
    return value;
  }),
});

export const uuidSchema = z.uuid();

/** Ajuste de stock desde los botones rápidos (+1, +10, −1…). */
export const stockDeltaSchema = z.number().int().min(-1000).max(1000).refine((n) => n !== 0);
