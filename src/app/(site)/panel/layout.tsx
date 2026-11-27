import { LiveRefresh } from "@/components/panel/live-refresh";
import { PanelNav } from "@/components/panel/panel-nav";
import { requireStaff } from "@/lib/staff/session";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const staff = await requireStaff();
  const items = [{ href: "/panel", label: "Salón" }];
  if (staff.role === "admin") {
    items.push({ href: "/panel/carta", label: "Carta y stock" }, { href: "/panel/mesas", label: "Mesas y QR" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <PanelNav items={items} />
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>
            {staff.displayName} · <span className="font-semibold">{staff.role === "admin" ? "Administrador" : "Mozo"}</span>
          </span>
          <LiveRefresh />
        </div>
      </div>
      {children}
    </div>
  );
}
