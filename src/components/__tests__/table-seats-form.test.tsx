import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TableSeatsForm } from "@/components/panel/table-seats-form";
import type { FormState } from "@/lib/forms";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

describe("TableSeatsForm", () => {
  it("cambia los lugares con el stepper, guarda y avisa", async () => {
    const action = vi.fn<Action>(async () => ({ status: "success", message: "Mesa 3: 6 lugares." }));
    const user = userEvent.setup();
    render(<TableSeatsForm action={action} tableNumber={3} seats={4} />);

    const input = screen.getByLabelText("Lugares de la Mesa 3");
    expect(input).toHaveValue("4");
    await user.click(screen.getByRole("button", { name: "Sumar un lugar a la Mesa 3" }));
    await user.click(screen.getByRole("button", { name: "Sumar un lugar a la Mesa 3" }));
    expect(input).toHaveValue("6");
    await user.click(screen.getByRole("button", { name: "Restar un lugar a la Mesa 3" }));
    await user.click(screen.getByRole("button", { name: "Sumar un lugar a la Mesa 3" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(action).toHaveBeenCalledTimes(1);
    expect(action.mock.calls[0][1].get("seats")).toBe("6");
    expect(await screen.findByRole("status")).toHaveTextContent("Mesa 3: 6 lugares.");
  });

  it("no deja salir del rango 1–30 con los botones", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TableSeatsForm action={vi.fn<Action>()} tableNumber={1} seats={1} />);
    expect(screen.getByRole("button", { name: "Restar un lugar a la Mesa 1" })).toBeDisabled();

    rerender(<TableSeatsForm action={vi.fn<Action>()} tableNumber={1} seats={29} />);
    const input = screen.getByLabelText("Lugares de la Mesa 1");
    expect(input).toHaveValue("29");
    await user.click(screen.getByRole("button", { name: "Sumar un lugar a la Mesa 1" }));
    expect(input).toHaveValue("30");
    expect(screen.getByRole("button", { name: "Sumar un lugar a la Mesa 1" })).toBeDisabled();
  });

  it("muestra el error en el campo y conserva lo escrito", async () => {
    const action = vi.fn<Action>(async () => ({
      status: "error",
      fieldErrors: { seats: "Los lugares tiene que estar entre 1 y 30" },
      values: { seats: "45" },
    }));
    const user = userEvent.setup();
    render(<TableSeatsForm action={action} tableNumber={2} seats={4} />);

    const input = screen.getByLabelText("Lugares de la Mesa 2");
    await user.clear(input);
    await user.type(input, "45");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    const error = await screen.findByText("Los lugares tiene que estar entre 1 y 30");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", error.id);
    expect(input).toHaveValue("45");
  });

  it("muestra un error general sin perder el valor", async () => {
    const action = vi.fn<Action>(async () => ({ status: "error", message: "No se pudo completar la acción. Probá de nuevo." }));
    const user = userEvent.setup();
    render(<TableSeatsForm action={action} tableNumber={5} seats={4} />);
    await user.click(screen.getByRole("button", { name: "Restar un lugar a la Mesa 5" }));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo completar la acción");
    expect(screen.getByLabelText("Lugares de la Mesa 5")).toHaveValue("3");
  });

  it("deshabilita el botón mientras guarda", async () => {
    let resolve: (state: FormState) => void = () => {};
    const action = vi.fn<Action>(() => new Promise<FormState>((r) => (resolve = r)));
    const user = userEvent.setup();
    render(<TableSeatsForm action={action} tableNumber={7} seats={4} />);
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByRole("button", { name: "Guardando…" })).toBeDisabled();
    resolve({ status: "idle" });
  });
});
