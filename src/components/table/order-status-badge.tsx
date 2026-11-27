import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/menu/types";

const STYLES: Record<OrderStatus, string> = {
  received: "bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-100",
  preparing: "bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100",
  delivered: "bg-green-100 text-green-900 dark:bg-green-900/60 dark:text-green-100",
  cancelled: "bg-stone-200 text-stone-700 line-through dark:bg-stone-700 dark:text-stone-200",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
