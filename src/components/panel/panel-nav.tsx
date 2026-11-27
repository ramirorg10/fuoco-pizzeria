"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BoxIcon, QrIcon, TableIcon } from "@/components/icons";

type Item = { href: string; label: string };

const ICONS: Record<string, typeof TableIcon> = {
  "/panel": TableIcon,
  "/panel/carta": BoxIcon,
  "/panel/mesas": QrIcon,
};

export function PanelNav({ items }: { items: Item[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Panel" className="-mb-px flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = item.href === "/panel" ? pathname === "/panel" : pathname.startsWith(item.href);
        const Icon = ICONS[item.href] ?? TableIcon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex shrink-0 items-center gap-2 rounded-t-xl px-3.5 py-3 text-sm font-semibold transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${
              active ? "text-foreground after:bg-accent" : "text-muted after:bg-transparent hover:text-foreground hover:after:bg-border-strong"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-accent" : ""}`} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
