import { useId } from "react";

import { SITE } from "@/lib/site";

/**
 * Isotipo de Fuoco: una llama cuya silueta encierra una porción de pizza (con dos pepperoni).
 * La porción es un hueco (`evenodd`), así que se ve bien sobre cualquier fondo, claro u oscuro.
 * Geometría en una cuadrícula de 32×32 pensada para seguir legible a 16 px.
 */
export const LOGO_MARK_PATH =
  "M16 1.5C17.3 6.3 26 10.6 26 19.6C26 25.4 21.6 30 16 30C10.4 30 6 25.4 6 19.6C6 15.3 8.4 12.1 11 9.7C11.2 12.3 12.4 13.7 13.8 14.3C13.4 9.7 14.4 5.1 16 1.5Z" +
  "M10.6 18.1Q16 15.3 21.4 18.1L16 27.6Z";
export const LOGO_DOTS = [
  { cx: 14.7, cy: 20.4, r: 1.35 },
  { cx: 17.5, cy: 22.9, r: 1.1 },
] as const;

type Tone = "brand" | "current";

type MarkProps = {
  className?: string;
  /** `brand`: degradé tomate → brasa. `current`: un solo color (`currentColor`), p. ej. para imprimir. */
  tone?: Tone;
  /** Si va junto al nombre escrito, el isotipo es decorativo. */
  decorative?: boolean;
  title?: string;
};

export function LogoMark({ className = "h-8 w-8", tone = "brand", decorative = false, title = SITE.name }: MarkProps) {
  const gradientId = `fuoco-${useId().replace(/:/g, "")}`;
  const fill = tone === "brand" ? `url(#${gradientId})` : "currentColor";

  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      data-logo-mark=""
      data-tone={tone}
      {...(decorative ? { "aria-hidden": true, focusable: false } : { role: "img", "aria-label": title })}
    >
      {!decorative && <title>{title}</title>}
      {tone === "brand" && (
        <defs>
          <linearGradient id={gradientId} x1="8" y1="30" x2="24" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: "var(--accent)" }} />
            <stop offset="1" style={{ stopColor: "var(--ember)" }} />
          </linearGradient>
        </defs>
      )}
      <path d={LOGO_MARK_PATH} fill={fill} fillRule="evenodd" />
      {LOGO_DOTS.map((dot) => (
        <circle key={dot.cx} {...dot} fill={fill} />
      ))}
    </svg>
  );
}

type LogoProps = {
  variant?: "full" | "mark";
  className?: string;
  /** Clases del isotipo (tamaño). */
  markClassName?: string;
  /** Clases del logotipo (tamaño de letra). */
  wordClassName?: string;
  tone?: Tone;
};

/** Logo de Fuoco: isotipo solo (`mark`) o isotipo + logotipo en Fraunces (`full`). */
export function Logo({
  variant = "full",
  className = "",
  markClassName = "h-8 w-8",
  wordClassName = "text-2xl",
  tone = "brand",
}: LogoProps) {
  if (variant === "mark") return <LogoMark className={`${markClassName} ${className}`} tone={tone} />;

  return (
    <span role="img" aria-label={SITE.name} className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className={`shrink-0 ${markClassName}`} tone={tone} decorative />
      <span aria-hidden="true" className={`display font-semibold tracking-[-0.03em] ${wordClassName}`}>
        {SITE.name}
      </span>
    </span>
  );
}
