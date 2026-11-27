import { LiveRefresh } from "@/components/panel/live-refresh";
import { PanelNav } from "@/components/panel/panel-nav";
import { requireStaff } from "@/lib/staff/session";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const staff = await requireStaff();
  const items = [{ href: "/panel", label: "Salón" }];
  if (staff.role === "admin") {
    items.push({ href: "/panel/carta", label: "Carta y stock" }, { href: "/panel/mesas", label: "Mesas y QR" });
  }
  const initials = staff.displayName
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-8">
      <div className="flex flex-col-reverse gap-3 border-b border-border sm:flex-row sm:items-end sm:justify-between print:hidden">
        <PanelNav items={items} />
        <div className="flex items-center justify-between gap-3 pb-2 text-sm sm:justify-end">
          <span className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="bg-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            >
              {initials}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-semibold">{staff.displayName}</span>
              <span className="block text-xs text-muted">{staff.role === "admin" ? "Administrador" : "Mozo"}</span>
            </span>
          </span>
          <LiveRefresh />
        </div>
      </div>
      {children}
    </div>
  );
}
