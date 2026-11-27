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
    <span className="inline-flex items-center gap-2 rounded-full bg-basil-soft px-3 py-1 text-xs font-semibold text-basil">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full rounded-full bg-basil opacity-75 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-basil" />
      </span>
      En vivo
    </span>
  );
}
