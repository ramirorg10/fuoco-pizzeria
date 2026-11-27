/**
 * Fotos de las pizzas de la carta (Unsplash, licencia Unsplash: uso libre y hotlink permitido).
 * Se sirven desde el CDN de Unsplash a través de `next/image` (ver `images.remotePatterns`).
 * Un producto sin foto (bebidas o pizzas nuevas) usa la ilustración de su categoría.
 */
export type ProductImage = { src: string; alt: string };

const UNSPLASH = "https://images.unsplash.com";

/** Clave: nombre normalizado (ver `normalizeProductName`). */
const PHOTOS: Record<string, { photo: string; alt: string }> = {
  muzzarella: {
    photo: "photo-1732223229355-95a1433404bf",
    alt: "Pizza de muzzarella con el queso derretido y aceitunas",
  },
  napolitana: {
    photo: "photo-1669895616443-5d21d5acc6e0",
    alt: "Pizza Napolitana con rodajas de tomate y albahaca",
  },
  fugazzeta: {
    photo: "photo-1634629377376-6c6bae2d8bcf",
    alt: "Fugazzeta rellena con cebolla dorada y queso",
  },
  calabresa: {
    photo: "photo-1628840042765-356cda07504e",
    alt: "Pizza calabresa con rodajas de longaniza",
  },
  margherita: {
    photo: "photo-1759283391598-83b0ceb0faef",
    alt: "Pizza Margherita con tomate, mozzarella fresca y albahaca",
  },
  "cuatro quesos": {
    photo: "photo-1662938979425-fc50e188b502",
    alt: "Pizza cuatro quesos gratinada",
  },
  "jamon y morrones": {
    photo: "photo-1692737580563-7ba2d896f0f6",
    alt: "Pizza de jamón cocido y morrones asados",
  },
  "rucula y crudo": {
    photo: "photo-1716237387757-db2149bf02d0",
    alt: "Pizza con rúcula fresca, jamón crudo y parmesano",
  },
  "muzzarella sin tacc": {
    photo: "photo-1594007654729-407eedc4be65",
    alt: "Pizza sin TACC con muzzarella, tomate fresco y albahaca",
  },
};

/** "  Rúcula   y CRUDO " → "rucula y crudo": sin tildes, minúsculas y espacios simples. */
export function normalizeProductName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Foto del producto por su nombre, o `null` si no tiene (se usa la ilustración de la categoría). */
export function productImage(name: string): ProductImage | null {
  const entry = PHOTOS[normalizeProductName(name)];
  if (!entry) return null;
  return { src: `${UNSPLASH}/${entry.photo}?auto=format&fit=crop&w=800&q=75`, alt: entry.alt };
}
