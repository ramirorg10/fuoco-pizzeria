import { LOGO_DOTS, LOGO_MARK_PATH } from "./logo";

/** Colores fijos de la marca para imágenes generadas (sin variables CSS). */
export const BRAND = {
  tomato: "#c2341b",
  ember: "#ec6a1c",
  cream: "#faf6ef",
  charcoal: "#15110e",
} as const;

/** Isotipo para `ImageResponse` (Satori no resuelve variables CSS: colores literales). */
export function OgMark({ size, color }: { size: number; color?: string }) {
  const fill = color ?? "url(#fuoco-og)";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id="fuoco-og" x1="8" y1="30" x2="24" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={BRAND.tomato} />
          <stop offset="1" stopColor={BRAND.ember} />
        </linearGradient>
      </defs>
      <path d={LOGO_MARK_PATH} fill={fill} fillRule="evenodd" />
      {LOGO_DOTS.map((dot) => (
        <circle key={dot.cx} cx={dot.cx} cy={dot.cy} r={dot.r} fill={fill} />
      ))}
    </svg>
  );
}
