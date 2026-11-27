"use client";

import { useSyncExternalStore } from "react";

import { MoonIcon, SunIcon } from "@/components/icons";
import { DEFAULT_THEME, THEME_COLORS, parseTheme, storeTheme, themeToggleLabel, toggleTheme, type Theme } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getSnapshot = (): Theme => parseTheme(document.documentElement.getAttribute("data-theme"));
const getServerSnapshot = (): Theme => DEFAULT_THEME;

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // Acceder a localStorage puede lanzar si el navegador lo bloquea.
    return null;
  }
}

/** Botón para alternar claro/oscuro. Aplica el tema en <html> y lo guarda en localStorage. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const onClick = () => {
    const next = toggleTheme(theme);
    document.documentElement.setAttribute("data-theme", next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[next]);
    storeTheme(safeLocalStorage(), next);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={themeToggleLabel(theme)}
      title={themeToggleLabel(theme)}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-surface text-foreground shadow-soft transition hover:bg-accent-soft hover:text-accent-ink motion-safe:active:scale-95 ${className}`}
    >
      {theme === "dark" ? <SunIcon className="h-[18px] w-[18px]" /> : <MoonIcon className="h-[18px] w-[18px]" />}
    </button>
  );
}
