import Link from "next/link";

import { logout } from "@/app/(site)/(auth)/actions";
import { Logo } from "@/components/brand/logo";
import { LogoutIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentUser } from "@/lib/auth/session";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="glass sticky top-0 z-30 border-b print:hidden">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={user ? "/panel" : "/"} className="rounded-lg transition-opacity hover:opacity-85">
          <Logo markClassName="h-8 w-8" wordClassName="text-[1.6rem]" />
        </Link>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <ThemeToggle />
          {user ? (
            <div className="flex min-w-0 items-center gap-3 text-sm">
              <span className="hidden max-w-[16rem] truncate text-muted sm:inline" title={user.email ?? undefined}>
                {user.email}
              </span>
              <form action={logout}>
                <button type="submit" className="btn-secondary btn-sm">
                  <LogoutIcon className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </form>
            </div>
          ) : (
            <Link href="/login" className="btn-secondary btn-sm">
              Acceso del personal
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
