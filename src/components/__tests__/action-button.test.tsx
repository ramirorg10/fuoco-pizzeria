import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ActionButton } from "@/components/panel/action-button";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

describe("ActionButton", () => {
  it("ejecuta la acción y refresca", async () => {
    const action = vi.fn(async () => ({ ok: true, message: "ok" }));
    render(<ActionButton action={action}>Atendido</ActionButton>);
    await userEvent.click(screen.getByRole("button", { name: "Atendido" }));
    expect(action).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalled();
  });

  it("pide confirmación en línea y permite arrepentirse", async () => {
    const action = vi.fn(async () => ({ ok: true, message: "ok" }));
    render(
      <ActionButton action={action} confirm="¿Cancelar el pedido?">
        Cancelar
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("¿Cancelar el pedido?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "No" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "No" }));
    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await userEvent.click(screen.getByRole("button", { name: "Sí" }));
    expect(action).toHaveBeenCalledOnce();
  });

  it("muestra el error que devuelve la acción", async () => {
    const action = vi.fn(async () => ({ ok: false, message: "Hay pedidos sin entregar." }));
    render(<ActionButton action={action}>Cobrar</ActionButton>);
    await userEvent.click(screen.getByRole("button", { name: "Cobrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Hay pedidos sin entregar.");
  });

  it("muestra un error si la acción falla por red", async () => {
    const action = vi.fn(async () => Promise.reject(new Error("offline")));
    render(<ActionButton action={action}>Cobrar</ActionButton>);
    await userEvent.click(screen.getByRole("button", { name: "Cobrar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/conexión/);
  });
});
