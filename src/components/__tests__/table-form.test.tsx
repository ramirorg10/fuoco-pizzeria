import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TableForm } from "@/components/panel/table-form";
import type { FormState } from "@/lib/forms";

describe("TableForm", () => {
  it("propone el siguiente número y muestra el éxito", async () => {
    const action = vi.fn(
      async (_state: FormState, _formData: FormData): Promise<FormState> => ({ status: "success", message: "Mesa 11 creada." }),
    );
    render(<TableForm action={action} suggestedNumber={11} />);

    expect(screen.getByLabelText("Número de mesa")).toHaveValue("11");
    expect(screen.getByLabelText("Lugares")).toHaveValue("4");
    await userEvent.click(screen.getByRole("button", { name: "Agregar mesa" }));

    expect(action.mock.calls[0][1].get("number")).toBe("11");
    expect(await screen.findByRole("status")).toHaveTextContent("Mesa 11 creada.");
  });

  it("marca el número duplicado y conserva lo escrito", async () => {
    const action = vi.fn(
      async (_state: FormState, _formData: FormData): Promise<FormState> => ({
        status: "error",
        fieldErrors: { number: "Ya existe la mesa 3." },
        values: { number: "3", seats: "6" },
      }),
    );
    render(<TableForm action={action} suggestedNumber={11} />);
    await userEvent.clear(screen.getByLabelText("Número de mesa"));
    await userEvent.type(screen.getByLabelText("Número de mesa"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Agregar mesa" }));

    const number = await screen.findByLabelText("Número de mesa");
    expect(await screen.findByText("Ya existe la mesa 3.")).toHaveAttribute("id", "number-error");
    expect(number).toHaveAttribute("aria-invalid", "true");
    expect(number).toHaveAttribute("aria-describedby", "number-error");
    expect(number).toHaveValue("3");
    expect(screen.getByLabelText("Lugares")).toHaveValue("6");
  });

  it("deshabilita el botón mientras crea la mesa", async () => {
    let resolve: (state: FormState) => void = () => {};
    const action = vi.fn(() => new Promise<FormState>((r) => (resolve = r)));
    render(<TableForm action={action} suggestedNumber={2} />);
    await userEvent.click(screen.getByRole("button", { name: "Agregar mesa" }));
    expect(await screen.findByRole("button", { name: "Creando…" })).toBeDisabled();
    resolve({ status: "idle" });
  });
});
