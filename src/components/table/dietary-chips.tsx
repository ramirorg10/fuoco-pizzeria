import { ALLERGEN_LABELS, DIETARY_LABELS, type Allergen, type DietaryTag } from "@/lib/menu/dietary";

const TONE: Record<DietaryTag, string> = {
  sin_tacc: "bg-basil-soft text-basil",
  vegetariano: "bg-basil-soft text-basil",
  vegano: "bg-basil-soft text-basil",
  picante: "bg-accent-soft text-accent-ink",
  sin_lactosa: "bg-sky-soft text-sky",
};

/** Etiquetas dietarias («Vegetariano», «Picante»…) y alérgenos de un producto, para el cliente. */
export function DietaryChips({ dietary, allergens }: { dietary: DietaryTag[]; allergens: Allergen[] }) {
  if (dietary.length === 0 && allergens.length === 0) return null;
  return (
    <div className="mt-2 space-y-1">
      {dietary.length > 0 && (
        <ul aria-label="Etiquetas" className="flex flex-wrap gap-1">
          {dietary.map((tag) => (
            <li key={tag} className={`chip px-2 py-px text-[11px] ${TONE[tag]}`}>
              {DIETARY_LABELS[tag]}
            </li>
          ))}
        </ul>
      )}
      {allergens.length > 0 && (
        <p className="text-[11px] text-muted">
          Contiene: {allergens.map((allergen) => ALLERGEN_LABELS[allergen].toLowerCase()).join(", ")}
        </p>
      )}
    </div>
  );
}
