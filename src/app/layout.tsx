import type { Metadata, Viewport } from "next";
import { Geist, Fraunces } from "next/font/google";

import { getMetadataBase } from "@/lib/metadata-base";
import { SITE } from "@/lib/site";
import { DEFAULT_THEME, THEME_COLORS, THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-serif-display", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: { default: `${SITE.name} · ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  appleWebApp: { title: SITE.name, capable: true, statusBarStyle: "default" },
  openGraph: { siteName: SITE.name, locale: "es_AR", type: "website" },
};

export const viewport: Viewport = {
  // Arranca en oscuro; el script de tema y el botón la cambian si la persona elige claro.
  themeColor: THEME_COLORS.dark,
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de abajo puede cambiar data-theme antes de hidratar.
    <html
      lang="es"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
      className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}
    >
      <head>
        {/* Aplica el tema guardado antes de pintar, sin parpadeo. No hay CSP con nonce en este proyecto. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:shadow-lift"
        >
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
