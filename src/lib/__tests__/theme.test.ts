import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME,
  THEME_COLORS,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  parseTheme,
  readStoredTheme,
  storeTheme,
  themeToggleLabel,
  toggleTheme,
} from "@/lib/theme";

describe("tema", () => {
  it("arranca en oscuro", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(THEME_COLORS.dark).toBe("#15110e");
  });

  it.each([
    ["light", "light"],
    ["dark", "dark"],
    [null, "dark"],
    [undefined, "dark"],
    ["", "dark"],
    ["LIGHT", "dark"],
    ["system", "dark"],
    [42, "dark"],
  ])("parseTheme(%j) → %s", (value, expected) => {
    expect(parseTheme(value)).toBe(expected);
  });

  it("alterna y nombra la acción del botón", () => {
    expect(toggleTheme("dark")).toBe("light");
    expect(toggleTheme("light")).toBe("dark");
    expect(themeToggleLabel("dark")).toBe("Cambiar a modo claro");
    expect(themeToggleLabel("light")).toBe("Cambiar a modo oscuro");
  });

  it("lee y guarda en el almacenamiento con la clave prevista", () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
    expect(readStoredTheme(storage)).toBe("dark");
    expect(storeTheme(storage, "light")).toBe(true);
    expect(data.get(THEME_STORAGE_KEY)).toBe("light");
    expect(readStoredTheme(storage)).toBe("light");
  });

  it("si el almacenamiento falta o lanza, no rompe y usa oscuro", () => {
    const broken = {
      getItem: vi.fn(() => {
        throw new Error("SecurityError");
      }),
      setItem: vi.fn(() => {
        throw new Error("QuotaExceededError");
      }),
    };
    expect(readStoredTheme(broken)).toBe("dark");
    expect(storeTheme(broken, "light")).toBe(false);
    expect(readStoredTheme(null)).toBe("dark");
    expect(storeTheme(undefined, "light")).toBe(false);
  });

  it("el script inicial aplica el tema guardado y tolera valores raros o errores", () => {
    const run = () => new Function(THEME_INIT_SCRIPT)();
    document.documentElement.setAttribute("data-theme", "dark");

    localStorage.setItem(THEME_STORAGE_KEY, "light");
    run();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    localStorage.setItem(THEME_STORAGE_KEY, "<script>");
    document.documentElement.setAttribute("data-theme", "dark");
    run();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(run).not.toThrow();
    spy.mockRestore();
    localStorage.clear();
  });
});
