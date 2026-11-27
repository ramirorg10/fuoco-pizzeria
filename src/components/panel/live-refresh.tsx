"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { useLiveUpdates } from "@/lib/realtime/use-live-updates";

/** Refresca los Server Components del panel cuando la base de datos avisa de un cambio. */
export function LiveRefresh() {
  const router = useRouter();
  const refresh = useCallback(() => router.refresh(), [router]);
  useLiveUpdates(["staff"], refresh, { pollMs: 20000 });

  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted ring-1 ring-border">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
      </span>
      En vivo
    </span>
  );
}
