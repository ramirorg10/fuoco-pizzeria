/** Tema visual. La app arranca en oscuro; la persona puede pasar a claro y se recuerda. */
export type Theme = "dark" | "light";

export const DEFAULT_THEME: Theme = "dark";
export const THEME_STORAGE_KEY = "fuoco-theme";
/** Color de la barra del navegador / pantalla de inicio para cada tema (= `--background`). */
export const THEME_COLORS: Record<Theme, string> = { dark: "#15110e", light: "#faf6ef" };

/** Cualquier valor desconocido (o ausente) vuelve al tema por defecto. */
export function parseTheme(value: unknown): Theme {
  return value === "light" || value === "dark" ? value : DEFAULT_THEME;
}

export function toggleTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function themeToggleLabel(theme: Theme): string {
  return theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem">;

/** Lee el tema guardado. Si el almacenamiento no existe o falla (modo privado, bloqueado), usa el de por defecto. */
export function readStoredTheme(storage: ReadableStorage | null | undefined): Theme {
  try {
    return parseTheme(storage?.getItem(THEME_STORAGE_KEY));
  } catch {
    // localStorage puede lanzar (cookies bloqueadas, cuota, modo privado): no es un error para la persona.
    return DEFAULT_THEME;
  }
}

/** Guarda el tema. Devuelve `false` si no se pudo (el cambio igual se aplica en la pestaña actual). */
export function storeTheme(storage: WritableStorage | null | undefined, theme: Theme): boolean {
  try {
    if (!storage) return false;
    storage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    // Igual que al leer: sin almacenamiento la elección dura hasta recargar.
    return false;
  }
}

/**
 * Script inline del layout raíz: aplica el tema guardado antes de pintar (sin parpadeo).
 * Mínimo y sin dependencias; el HTML ya llega con `data-theme="dark"`.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?${JSON.stringify(
  THEME_COLORS.light,
)}:${JSON.stringify(THEME_COLORS.dark)})}}catch(e){}})();`;
