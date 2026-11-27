/**
 * Etiquetas dietarias y alérgenos de la carta. Las listas coinciden con los `check` de
 * `products.dietary` y `products.allergens` (migración 20261127030000_menu_info.sql).
 */
export const DIETARY_TAGS = ["sin_tacc", "vegetariano", "vegano", "picante", "sin_lactosa"] as const;
export const ALLERGENS = ["gluten", "lactosa", "huevo", "frutos_secos", "mani", "soja", "pescado", "sulfitos"] as const;

export type DietaryTag = (typeof DIETARY_TAGS)[number];
export type Allergen = (typeof ALLERGENS)[number];

export const DIETARY_LABELS: Record<DietaryTag, string> = {
  sin_tacc: "Sin TACC",
  vegetariano: "Vegetariano",
  vegano: "Vegano",
  picante: "Picante",
  sin_lactosa: "Sin lactosa",
};

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: "Gluten",
  lactosa: "Lactosa",
  huevo: "Huevo",
  frutos_secos: "Frutos secos",
  mani: "Maní",
  soja: "Soja",
  pescado: "Pescado",
  sulfitos: "Sulfitos",
};

function knownValues<T extends string>(allowed: readonly T[], values: readonly string[]): T[] {
  const set = new Set<string>(values);
  // Orden canónico y sin duplicados, para mostrar y guardar siempre igual.
  return allowed.filter((value) => set.has(value));
}

/** Se queda con las etiquetas conocidas, sin duplicados y en el orden canónico. */
export function normalizeDietary(values: readonly string[]): DietaryTag[] {
  return knownValues(DIETARY_TAGS, values);
}

export function normalizeAllergens(values: readonly string[]): Allergen[] {
  return knownValues(ALLERGENS, values);
}
