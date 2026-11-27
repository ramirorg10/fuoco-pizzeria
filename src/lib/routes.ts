/** Rutas que exigen sesión iniciada. */
const PROTECTED_PREFIXES = ["/panel"] as const;

/** Rutas de autenticación: un usuario con sesión no tiene que verlas. */
const AUTH_PATHS = ["/login"] as const;

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

export function isAuthPath(pathname: string) {
  return AUTH_PATHS.some((path) => matchesPrefix(pathname, path));
}

/**
 * Devuelve un destino interno seguro tras el login. Evita open redirects
 * (`//evil.com`, `https://…`, `/\evil.com`) y vuelve a /panel por defecto.
 */
export function safeNextPath(value: unknown, fallback = "/panel"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://localhost");
    if (url.origin !== "http://localhost") return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}
