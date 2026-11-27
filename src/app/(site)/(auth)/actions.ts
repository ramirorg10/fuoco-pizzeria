"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authErrorMessage } from "@/lib/auth/messages";
import { loginSchema, zodFieldErrors } from "@/lib/auth/schema";
import { textField, type FormState } from "@/lib/forms";
import { safeNextPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = textField(formData, "email");
  const parsed = loginSchema.safeParse({ email, password: textField(formData, "password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: zodFieldErrors(parsed.error), values: { email } };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { status: "error", message: authErrorMessage(error), values: { email } };
  }

  revalidatePath("/", "layout");
  redirect(safeNextPath(textField(formData, "next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
