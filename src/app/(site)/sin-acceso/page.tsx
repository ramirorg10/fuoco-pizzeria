import type { Metadata } from "next";

import { logout } from "@/app/(site)/(auth)/actions";

export const metadata: Metadata = { title: "Sin acceso" };

export default function NoAccessPage() {
  return (
    <section className="mx-auto max-w-md space-y-4 py-12 text-center">
      <h1 className="font-serif text-2xl font-semibold">Tu cuenta no tiene acceso al panel</h1>
      <p className="text-muted">
        Iniciaste sesión, pero tu usuario no está dado de alta como personal. Pedile a un administrador que te agregue.
      </p>
      <form action={logout}>
        <button type="submit" className="btn-secondary">
          Cerrar sesión
        </button>
      </form>
    </section>
  );
}
