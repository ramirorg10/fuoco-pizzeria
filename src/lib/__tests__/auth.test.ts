import { describe, expect, it } from "vitest";

import { authErrorMessage } from "@/lib/auth/messages";
import { loginSchema, zodFieldErrors } from "@/lib/auth/schema";

describe("loginSchema", () => {
  it("normaliza el email", () => {
    const result = loginSchema.parse({ email: "  Demo@Example.COM ", password: "x" });
    expect(result.email).toBe("demo@example.com");
  });

  it("rechaza email inválido y contraseña vacía", () => {
    const result = loginSchema.safeParse({ email: "no-es-email", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(zodFieldErrors(result.error)).toEqual({
        email: "Ingresá un email válido",
        password: "Ingresá tu contraseña",
      });
    }
  });
});

describe("loginSchema: límites", () => {
  it("rechaza entradas desmesuradas antes de llamar a Supabase", () => {
    const longPassword = loginSchema.safeParse({ email: "a@b.co", password: "x".repeat(129) });
    expect(longPassword.success).toBe(false);
    if (!longPassword.success) expect(zodFieldErrors(longPassword.error).password).toContain("demasiado larga");

    const longEmail = loginSchema.safeParse({ email: `${"a".repeat(250)}@b.co`, password: "x" });
    expect(longEmail.success).toBe(false);
    if (!longEmail.success) expect(zodFieldErrors(longEmail.error).email).toContain("demasiado largo");

    expect(loginSchema.safeParse({ email: "a@b.co", password: "x".repeat(128) }).success).toBe(true);
  });
});

describe("authErrorMessage", () => {
  it("traduce códigos conocidos", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe("Email o contraseña incorrectos.");
  });

  it("reconoce el mensaje antiguo sin código", () => {
    expect(authErrorMessage({ message: "Invalid login credentials" })).toBe(
      "Email o contraseña incorrectos.",
    );
  });

  it("trata el 429 como límite de intentos", () => {
    expect(authErrorMessage({ status: 429 })).toContain("Demasiados intentos");
  });

  it("no filtra mensajes internos desconocidos", () => {
    const message = authErrorMessage({ message: "relation auth.users does not exist" });
    expect(message).not.toContain("relation");
  });

  it("tiene un mensaje para errores nulos", () => {
    expect(authErrorMessage(null)).toContain("inesperado");
  });
});
