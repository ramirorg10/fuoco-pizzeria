import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/menu/types";

export const ORDER_STATUS_STYLES: Record<OrderStatus, { chip: string; dot: string; bar: string }> = {
  received: { chip: "bg-sky-soft text-sky", dot: "bg-sky", bar: "bg-sky" },
  preparing: { chip: "bg-amber-soft text-amber", dot: "bg-amber", bar: "bg-amber" },
  delivered: { chip: "bg-basil-soft text-basil", dot: "bg-basil", bar: "bg-basil" },
  cancelled: { chip: "bg-surface-2 text-muted line-through", dot: "bg-muted", bar: "bg-border-strong" },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const style = ORDER_STATUS_STYLES[status];
  return (
    <span className={`chip ${style.chip}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot} ${status === "preparing" ? "motion-safe:animate-pulse" : ""}`} />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
