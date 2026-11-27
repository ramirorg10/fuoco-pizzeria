import Link from "next/link";

import { logout } from "@/app/(site)/(auth)/actions";
import { getCurrentUser } from "@/lib/auth/session";
import { SITE } from "@/lib/site";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-border bg-surface/80 backdrop-blur print:hidden">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={user ? "/panel" : "/"} className="flex items-center gap-2 font-serif text-xl font-semibold">
          <span aria-hidden="true">🔥</span> {SITE.name}
        </Link>
        {user ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden max-w-[16rem] truncate text-muted sm:inline" title={user.email ?? undefined}>
              {user.email}
            </span>
            <form action={logout}>
              <button type="submit" className="btn-secondary">
                Cerrar sesión
              </button>
            </form>
          </div>
        ) : (
          <Link href="/login" className="btn-secondary text-sm">
            Acceso del personal
          </Link>
        )}
      </div>
    </header>
  );
}
