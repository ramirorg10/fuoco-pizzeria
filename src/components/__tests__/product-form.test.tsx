import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ProductForm, type ProductFormDefaults } from "@/components/panel/product-form";
import type { FormState } from "@/lib/forms";

const defaults: ProductFormDefaults = {
  name: "Fugazzeta",
  description: "Con cebolla",
  category: "pizza",
  price: "15500",
  stock: "12",
  position: "3",
  is_active: true,
  dietary: ["vegetariano"],
  allergens: ["gluten", "lactosa"],
};

describe("ProductForm", () => {
  it("envía los campos y el checkbox", async () => {
    const action = vi.fn(async (_state: FormState, _formData: FormData): Promise<FormState> => ({ status: "idle" }));
    render(<ProductForm action={action} defaults={defaults} submitLabel="Guardar cambios" />);

    await userEvent.clear(screen.getByLabelText("Precio (ARS)"));
    await userEvent.type(screen.getByLabelText("Precio (ARS)"), "16.000");
    await userEvent.click(screen.getByLabelText("Visible en la carta"));
    expect(screen.getByLabelText("Vegetariano")).toBeChecked();
    expect(screen.getByLabelText("Gluten")).toBeChecked();
    await userEvent.click(screen.getByLabelText("Vegetariano"));
    await userEvent.click(screen.getByLabelText("Picante"));
    await userEvent.click(screen.getByLabelText("Huevo"));
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    const formData = action.mock.calls[0][1];
    expect(formData.get("name")).toBe("Fugazzeta");
    expect(formData.get("price")).toBe("16.000");
    expect(formData.get("category")).toBe("pizza");
    expect(formData.get("is_active")).toBeNull();
    expect(formData.getAll("dietary")).toEqual(["picante"]);
    expect(formData.getAll("allergens")).toEqual(["gluten", "lactosa", "huevo"]);
  });

  it("muestra errores por campo y conserva lo escrito, incluido el checkbox", async () => {
    const action = vi.fn(
      async (_state: FormState, _formData: FormData): Promise<FormState> => ({
        status: "error",
        message: "Revisá los campos marcados.",
        fieldErrors: { price: "Ingresá un precio válido, por ejemplo 12.500", stock: "El stock tiene que ser un número entero" },
        values: { name: "Nueva", description: "", category: "bebida", price: "gratis", stock: "x", position: "0", is_active: "", dietary: "sin_tacc", allergens: "" },
      }),
    );
    render(<ProductForm action={action} defaults={defaults} submitLabel="Guardar cambios" />);
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Revisá los campos marcados.");
    const price = screen.getByLabelText("Precio (ARS)");
    expect(price).toHaveValue("gratis");
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(price).toHaveAttribute("aria-describedby", "price-error");
    expect(screen.getByText(/precio válido/)).toHaveAttribute("id", "price-error");

    const stock = screen.getByLabelText("Stock");
    expect(stock).toHaveAttribute("aria-describedby", "stock-error stock-hint");
    expect(screen.getByLabelText("Nombre")).toHaveValue("Nueva");
    expect(screen.getByLabelText("Categoría")).toHaveValue("bebida");
    expect(screen.getByLabelText("Visible en la carta")).not.toBeChecked();
    expect(screen.getByLabelText("Sin TACC")).toBeChecked();
    expect(screen.getByLabelText("Vegetariano")).not.toBeChecked();
    expect(screen.getByLabelText("Gluten")).not.toBeChecked();
  });

  it("deshabilita el envío mientras está pendiente", async () => {
    let resolve: (state: FormState) => void = () => {};
    const action = vi.fn(() => new Promise<FormState>((r) => (resolve = r)));
    render(<ProductForm action={action} defaults={defaults} submitLabel="Crear producto" />);

    await userEvent.click(screen.getByRole("button", { name: "Crear producto" }));
    expect(await screen.findByRole("button", { name: "Guardando…" })).toBeDisabled();
    resolve({ status: "idle" });
    expect(await screen.findByRole("button", { name: "Crear producto" })).toBeEnabled();
  });
});
