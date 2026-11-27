import { ImageResponse } from "next/og";

import { BRAND, OgMark } from "@/components/brand/og-mark";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name} · ${SITE.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagen para compartir el enlace: logo, claim y una tarjeta con los tres pasos. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: BRAND.charcoal,
          backgroundImage: "radial-gradient(circle at 85% 0%, rgba(236,106,28,0.32), rgba(21,17,14,0) 60%)",
          color: BRAND.cream,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <OgMark size={96} />
          <span style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2 }}>{SITE.name}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, maxWidth: 900 }}>
            Pedí desde la mesa. Sin apps, sin esperas.
          </span>
          <span style={{ fontSize: 30, color: "#d9cbbb", maxWidth: 900 }}>{SITE.description}</span>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {["Escaneá el QR", "Pedí", "Llamá al mozo", "Pedí la cuenta"].map((step) => (
            <span
              key={step}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                fontSize: 26,
                background: "rgba(250,246,239,0.08)",
                border: "1px solid rgba(250,246,239,0.18)",
              }}
            >
              {step}
            </span>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
