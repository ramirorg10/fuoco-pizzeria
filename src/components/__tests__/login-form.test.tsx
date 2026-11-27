import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/components/login-form";
import type { FormState } from "@/lib/forms";

describe("LoginForm", () => {
  it("muestra el error de la acción, conserva el email y envía el destino", async () => {
    const action = vi.fn(
      async (_state: FormState, _formData: FormData): Promise<FormState> => ({
        status: "error",
        message: "Email o contraseña incorrectos.",
        values: { email: "admin@fuoco.demo" },
      }),
    );
    render(<LoginForm action={action} next="/panel/carta" />);

    await userEvent.type(screen.getByLabelText("Email"), "admin@fuoco.demo");
    await userEvent.type(screen.getByLabelText("Contraseña"), "mala");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos.");
    expect(screen.getByLabelText("Email")).toHaveValue("admin@fuoco.demo");
    const formData = action.mock.calls[0][1];
    expect(formData.get("next")).toBe("/panel/carta");
    expect(formData.get("password")).toBe("mala");
  });

  it("marca los campos con error y los enlaza con su mensaje", async () => {
    const action = vi.fn(
      async (): Promise<FormState> => ({
        status: "error",
        fieldErrors: { email: "Ingresá un email válido" },
      }),
    );
    render(<LoginForm action={action} />);
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const email = screen.getByLabelText("Email");
    expect(await screen.findByText("Ingresá un email válido")).toHaveAttribute("id", "email-error");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "email-error");
  });
});
