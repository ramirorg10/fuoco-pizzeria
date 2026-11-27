"use client";

import { useEffect, useEffectEvent } from "react";

import { getBrowserClient } from "@/lib/supabase/client";

type Options = {
  /** Polling de respaldo por si Realtime no está disponible. */
  pollMs?: number;
  /** Agrupa ráfagas de avisos (p. ej. un pedido con varias líneas). */
  debounceMs?: number;
};

/**
 * Se suscribe a canales Broadcast de Supabase y llama a `onChange` cuando llega
 * un aviso, cuando la pestaña vuelve a estar visible, al recuperar la conexión y
 * cada `pollMs` como respaldo. Los avisos no llevan datos: `onChange` vuelve a pedirlos.
 */
export function useLiveUpdates(topics: readonly string[], onChange: () => void, options: Options = {}) {
  const { pollMs = 15000, debounceMs = 250 } = options;
  const notify = useEffectEvent(onChange);
  const topicsKey = topics.join("|");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => notify(), debounceMs);
    };

    let supabase: ReturnType<typeof getBrowserClient> | null = null;
    try {
      supabase = getBrowserClient();
    } catch (error) {
      console.error("Realtime no disponible, se usa solo polling", error);
    }

    const channels =
      supabase === null
        ? []
        : topicsKey.split("|").filter(Boolean).map((topic) =>
            supabase.channel(topic, { config: { private: false } })
              .on("broadcast", { event: "changed" }, schedule)
              .subscribe(),
          );

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") notify();
    }, pollMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", schedule);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", schedule);
      channels.forEach((channel) => void supabase?.removeChannel(channel));
    };
  }, [topicsKey, pollMs, debounceMs]);
}
