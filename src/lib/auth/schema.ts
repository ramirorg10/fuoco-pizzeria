import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, { message: "El email es demasiado largo" })
    .pipe(z.email({ message: "Ingresá un email válido" })),
  password: z
    .string()
    .min(1, { message: "Ingresá tu contraseña" })
    .max(128, { message: "La contraseña es demasiado larga" }),
});

export function zodFieldErrors(error: z.ZodError): Partial<Record<string, string>> {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return fieldErrors;
}
