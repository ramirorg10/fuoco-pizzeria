import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { getCurrentUser, requireUser } from "@/lib/auth/session";
import type { StaffRole } from "@/lib/menu/types";
import { createClient } from "@/lib/supabase/server";

export type StaffMember = { id: string; email: string | null; role: StaffRole; displayName: string };

/** Miembro del personal de la petición actual, o null (sin sesión o sin alta en `staff`). */
export const getStaffMember = cache(async (): Promise<StaffMember | null> => {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff")
    .select("role, display_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("getStaffMember", error.code, error.message);
    return null;
  }
  if (!data) return null;
  return { id: user.id, email: user.email, role: data.role, displayName: data.display_name };
});

/** Páginas del panel: exige sesión y alta como personal. */
export async function requireStaff(): Promise<StaffMember> {
  await requireUser();
  const staff = await getStaffMember();
  if (!staff) redirect("/sin-acceso");
  return staff;
}

export async function requireAdmin(): Promise<StaffMember> {
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect("/panel?aviso=solo-admin");
  return staff;
}
