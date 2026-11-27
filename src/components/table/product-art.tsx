import { DrinkIcon, PizzaIcon } from "@/components/icons";
import type { ProductCategory } from "@/lib/menu/types";

const ART: Record<ProductCategory, { bg: string; Icon: typeof PizzaIcon }> = {
  pizza: {
    bg: "bg-[radial-gradient(circle_at_30%_25%,#ffb36b_0%,#ec6a1c_45%,#c2341b_100%)]",
    Icon: PizzaIcon,
  },
  bebida: {
    bg: "bg-[radial-gradient(circle_at_30%_25%,#bfe6c9_0%,#5fae7c_50%,#2c7a4b_100%)]",
    Icon: DrinkIcon,
  },
};

/** Ilustración de producto por categoría: degradé cálido (pizzas) o albahaca (bebidas) con su ícono. */
export function ProductArt({
  category,
  className = "h-16 w-16",
  muted = false,
}: {
  category: ProductCategory;
  className?: string;
  muted?: boolean;
}) {
  const { bg, Icon } = ART[category];
  return (
    <div
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_14px_-8px_rgb(0_0_0/0.45)] ${bg} ${muted ? "grayscale" : ""} ${className}`}
    >
      <span className="absolute -top-1/3 -right-1/4 h-2/3 w-2/3 rounded-full bg-white/20 blur-md" />
      <Icon className="relative h-1/2 w-1/2 drop-shadow-sm" />
    </div>
  );
}
