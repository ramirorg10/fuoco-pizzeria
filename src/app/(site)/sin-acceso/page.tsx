import type { Metadata } from "next";

import { logout } from "@/app/(site)/(auth)/actions";
import { StatusIcon, StatusScreen } from "@/components/brand/status-screen";
import { LockIcon, LogoutIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Sin acceso" };

export default function NoAccessPage() {
  return (
    <StatusScreen
      title="Tu cuenta no tiene acceso al panel"
      visual={
        <StatusIcon tone="amber">
          <LockIcon className="h-7 w-7" />
        </StatusIcon>
      }
      actions={
        <form action={logout}>
          <button type="submit" className="btn-secondary">
            <LogoutIcon className="h-4 w-4" />
            Cerrar sesión
          </button>
        </form>
      }
    >
      <p>Iniciaste sesión, pero tu usuario no está dado de alta como personal. Pedile a un administrador que te agregue.</p>
    </StatusScreen>
  );
}
