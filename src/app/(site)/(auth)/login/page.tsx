import type { Metadata } from "next";

import { login } from "@/app/(site)/(auth)/actions";
import { LoginForm } from "@/components/login-form";
import { safeNextPath } from "@/lib/routes";

export const metadata: Metadata = { title: "Acceso del personal" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(Array.isArray(params.next) ? params.next[0] : params.next);

  return (
    <div className="mx-auto max-w-sm">
      <div className="card p-6 sm:p-8">
        <h1 className="mb-1 font-serif text-2xl font-semibold">Acceso del personal</h1>
        <p className="mb-6 text-sm text-muted">
          Solo para mozos y administradores. Los clientes piden desde el QR de su mesa, sin cuenta.
        </p>
        <LoginForm action={login} next={next} />
      </div>
    </div>
  );
}
