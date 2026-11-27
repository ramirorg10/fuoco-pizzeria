"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

export function PanelNav({ items }: { items: Item[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Panel" className="flex gap-2 overflow-x-auto">
      {items.map((item) => {
        const active = item.href === "/panel" ? pathname === "/panel" : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              active ? "bg-accent text-accent-contrast" : "border border-border bg-surface hover:bg-accent-soft"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
