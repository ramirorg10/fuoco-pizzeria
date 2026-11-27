import Image from "next/image";

import type { ProductImage } from "@/lib/menu/product-images";

type Props = {
  image: ProductImage;
  /** Ancho con el que se muestra, para que `next/image` elija la variante justa. */
  sizes: string;
  className?: string;
  /** Las primeras fotos visibles se piden antes (above the fold). */
  eager?: boolean;
  muted?: boolean;
  /** Imagen decorativa (el nombre del producto ya está al lado): `alt=""`. */
  decorative?: boolean;
};

/** Foto de producto con fondo de color mientras carga y versión atenuada para «Sin stock». */
export function ProductPhoto({ image, sizes, className = "", eager = false, muted = false, decorative = false }: Props) {
  return (
    <div className={`relative overflow-hidden bg-[linear-gradient(135deg,#f0d9c2,#e6b98f)] dark:bg-[linear-gradient(135deg,#3a2a1f,#4a3020)] ${className}`}>
      <Image
        src={image.src}
        alt={decorative ? "" : image.alt}
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        className={`object-cover transition duration-500 ${muted ? "opacity-60 grayscale" : ""}`}
      />
    </div>
  );
}
