import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PrintableTableCard, type PrintableTable } from "@/components/panel/printable-table-card";
import type { FormState } from "@/lib/forms";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const TABLE: PrintableTable = {
  id: "66666666-6666-4666-8666-666666666666",
  number: 4,
  seats: 4,
  is_active: true,
  url: "https://fuoco.test/mesa/f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c",
  svg: '<svg viewBox="0 0 10 10"><path d="M0 0h10v10H0z"/></svg>',
};

function fakeActions() {
  const ok = { ok: true, message: "ok" };
  return {
    updateSeats: vi.fn(async (_state: FormState, _formData: FormData): Promise<FormState> => ({ status: "idle" })),
    rotateToken: vi.fn(async () => ok),
    toggleActive: vi.fn(async () => ok),
    remove: vi.fn(async () => ok),
  };
}

describe("PrintableTableCard", () => {
  it("el isotipo de la tarjeta imprimible no depende de un degradé (url(#…))", () => {
    const { container } = render(
      <ul>
        <PrintableTableCard table={TABLE} actions={fakeActions()} />
      </ul>,
    );
    const card = screen.getByRole("listitem", { name: "Mesa 4" });
    expect(within(card).getByRole("img", { name: "Fuoco" })).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Código QR de la mesa 4" })).toBeInTheDocument();

    const marks = container.querySelectorAll("svg[data-logo-mark]");
    expect(marks).toHaveLength(1);
    const mark = marks[0];
    expect(mark.querySelector("linearGradient")).toBeNull();
    const shapes = mark.querySelectorAll("path, circle");
    expect(shapes.length).toBeGreaterThan(0);
    for (const shape of shapes) {
      expect(shape.getAttribute("fill")).toBe("currentColor");
    }
    expect(mark.outerHTML).not.toContain("url(#");
  });

  it("eliminar pide una confirmación clara y solo borra al confirmar", async () => {
    const actions = fakeActions();
    const user = userEvent.setup();
    render(
      <ul>
        <PrintableTableCard table={TABLE} actions={actions} />
      </ul>,
    );

    await user.click(screen.getByRole("button", { name: "Eliminar la Mesa 4" }));
    expect(
      screen.getByText("¿Eliminar la Mesa 4? Se borra su QR y su historial. No se puede deshacer."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "No" }));
    expect(actions.remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Eliminar la Mesa 4" }));
    await user.click(screen.getByRole("button", { name: "Sí" }));
    expect(actions.remove).toHaveBeenCalledTimes(1);
    expect(actions.rotateToken).not.toHaveBeenCalled();
    expect(actions.toggleActive).not.toHaveBeenCalled();
  });

  it("muestra el error si no se puede eliminar", async () => {
    const actions = fakeActions();
    actions.remove.mockResolvedValueOnce({ ok: false, message: "La mesa tiene la cuenta abierta: cobrala antes de eliminarla." });
    const user = userEvent.setup();
    render(
      <ul>
        <PrintableTableCard table={TABLE} actions={actions} />
      </ul>,
    );
    await user.click(screen.getByRole("button", { name: "Eliminar la Mesa 4" }));
    await user.click(screen.getByRole("button", { name: "Sí" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("cobrala antes de eliminarla");
  });
});
