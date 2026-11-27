/**
 * Límite de peticiones en memoria con ventana deslizante. Es POR INSTANCIA del servidor:
 * en Vercel cada instancia lleva su propia cuenta. Alcanza para frenar abusos de una mesa;
 * para un límite global habría que usar un almacén compartido (p. ej. Redis).
 */
export function createRateLimiter({ limit, windowMs, maxKeys = 5000 }: { limit: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, number[]>();

  return {
    /** Registra un intento y devuelve `false` si la clave superó el límite en la ventana. */
    take(key: string, now: number = Date.now()): boolean {
      const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(now);
      hits.delete(key); // reinsertar = la clave pasa a ser la más reciente
      hits.set(key, recent);
      // Memoria acotada: se descarta la clave usada hace más tiempo.
      if (hits.size > maxKeys) {
        const oldest = hits.keys().next().value;
        if (oldest !== undefined) hits.delete(oldest);
      }
      return true;
    },
  };
}

/** 10 preguntas por minuto por mesa (token). */
export const chatRateLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });
