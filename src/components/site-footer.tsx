import { Logo } from "@/components/brand/logo";
import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border print:hidden">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6">
        <Logo markClassName="h-6 w-6" wordClassName="text-lg text-foreground" />
        <p>{SITE.tagline} · Pedidos por QR</p>
      </div>
    </footer>
  );
}
