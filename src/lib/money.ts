const arsWhole = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const arsCents = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2 });

/** Formatea centavos como pesos argentinos: 1250000 → "$ 12.500"; 1250050 → "$ 12.500,50". */
export function formatPrice(cents: number): string {
  const formatter = cents % 100 === 0 ? arsWhole : arsCents;
  return formatter.format(cents / 100).replace(/ /g, " ");
}

/** Centavos al formato que acepta el formulario de precio: 1250000 → "12500"; 1250050 → "12500,50". */
export function centsToInput(cents: number): string {
  const pesos = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(pesos) : `${pesos},${String(rest).padStart(2, "0")}`;
}

/** Convierte un precio escrito por una persona ("12.500", "12500,50", "$ 9000") a centavos. */
export function parsePriceToCents(input: string): number | null {
  const cleaned = input.replace(/[$\s]/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) return null;
  const [integer, decimals = ""] = cleaned.replace(/\./g, "").split(",");
  const cents = Number(integer) * 100 + Number(decimals.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}
