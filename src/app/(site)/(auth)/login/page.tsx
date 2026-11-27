import type { Metadata } from "next";

import { login } from "@/app/(site)/(auth)/actions";
import { StatusScreen } from "@/components/brand/status-screen";
import { LoginForm } from "@/components/login-form";
import { safeNextPath } from "@/lib/routes";

export const metadata: Metadata = { title: "Acceso del personal" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(Array.isArray(params.next) ? params.next[0] : params.next);

  return (
    <StatusScreen title="Acceso del personal">
      <p className="text-sm">Solo para mozos y administradores. Los clientes piden desde el QR de su mesa, sin cuenta.</p>
      <div className="mt-7 text-left text-foreground">
        <LoginForm action={login} next={next} />
      </div>
    </StatusScreen>
  );
}
