import { ImageResponse } from "next/og";

import { BRAND, OgMark } from "@/components/brand/og-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícono para la pantalla de inicio de iOS: isotipo crema sobre el degradé de la marca. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(135deg, ${BRAND.tomato} 0%, ${BRAND.ember} 100%)`,
        }}
      >
        <OgMark size={124} color={BRAND.cream} />
      </div>
    ),
    { ...size },
  );
}
