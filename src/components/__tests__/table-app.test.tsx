import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TableApp, type TableActions } from "@/components/table/table-app";
import type { TableState } from "@/lib/menu/types";
import { useLiveUpdates } from "@/lib/realtime/use-live-updates";

vi.mock("@/lib/realtime/use-live-updates", () => ({ useLiveUpdates: vi.fn() }));

const TOKEN = "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c";
const MUZZA = "11111111-1111-4111-8111-111111111111";
const RUCULA = "22222222-2222-4222-8222-222222222222";
const AGUA = "33333333-3333-4333-8333-333333333333";

const baseState: TableState = {
  table: { number: 4 },
  products: [
    { id: MUZZA, name: "Muzzarella", description: "Clásica", category: "pizza", priceCents: 1200000, available: true, dietary: ["vegetariano"], allergens: ["gluten", "lactosa"] },
    { id: RUCULA, name: "Rúcula y crudo", description: "", category: "pizza", priceCents: 1800000, available: false, dietary: [], allergens: ["gluten", "lactosa"] },
    { id: AGUA, name: "Agua sin gas", description: "", category: "bebida", priceCents: 250000, available: true, dietary: ["sin_tacc", "vegano", "sin_lactosa"], allergens: [] },
  ],
  session: null,
};

const withOrder: TableState = {
  ...baseState,
  session: {
    status: "open",
    totalCents: 2400000,
    waiterCalled: false,
    orders: [
      {
        id: "44444444-4444-4444-8444-444444444444",
        status: "received",
        createdAt: "2026-11-27T21:00:00Z",
        totalCents: 2400000,
        notes: "Sin aceitunas",
        items: [{ name: "Muzzarella", quantity: 2, unitPriceCents: 1200000 }],
      },
    ],
  },
};

function fakeActions(overrides: Partial<TableActions> = {}): TableActions {
  return {
    placeOrder: vi.fn(async () => ({ ok: true, message: "¡Pedido enviado a la cocina!", state: withOrder })),
    callWaiter: vi.fn(async () => ({
      ok: true,
      message: "Listo, el mozo ya viene.",
      state: { ...withOrder, session: { ...withOrder.session!, waiterCalled: true } },
    })),
    requestBill: vi.fn(async () => ({
      ok: true,
      message: "Pedimos tu cuenta. El mozo te la acerca enseguida.",
      state: { ...withOrder, session: { ...withOrder.session!, status: "bill_requested" as const } },
    })),
    ...overrides,
  };
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

describe("TableApp", () => {
  it("muestra la carta y marca «Sin stock» sin botón para pedir", () => {
    render(<TableApp token={TOKEN} initialState={baseState} actions={fakeActions()} />);

    expect(screen.getByRole("heading", { name: "Mesa 4" })).toBeInTheDocument();
    const rucula = screen.getByRole("listitem", { name: "Rúcula y crudo" });
    expect(within(rucula).getByText("Sin stock")).toBeInTheDocument();
    expect(within(rucula).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/unidades|quedan/i)).not.toBeInTheDocument();
  });

  it("muestra las etiquetas y alérgenos de cada producto", () => {
    render(<TableApp token={TOKEN} initialState={baseState} actions={fakeActions()} />);

    const muzza = screen.getByRole("listitem", { name: "Muzzarella" });
    expect(within(within(muzza).getByRole("list", { name: "Etiquetas" })).getByText("Vegetariano")).toBeInTheDocument();
    expect(within(muzza).getByText("Contiene: gluten, lactosa")).toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Rúcula y crudo" })).queryByRole("list", { name: "Etiquetas" })).toBeNull();
    expect(screen.getByRole("button", { name: "Pregúntele a Fuoco" })).toBeInTheDocument();
  });

  it("desde el chat llama al mozo con la consulta y el aviso queda visible sobre el panel", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ answer: "No lo sé. Si desea, toque Llamar al mozo.", needsWaiter: true })),
    );
    const actions = fakeActions();
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);

    await user.click(screen.getByRole("button", { name: "Pregúntele a Fuoco" }));
    const chat = screen.getByRole("dialog", { name: "Pregúntele a Fuoco" });
    await user.click(within(chat).getByRole("button", { name: "¿Qué es apto celíaco?" }));
    await user.click(await within(chat).findByRole("button", { name: "Llamar al mozo" }));

    expect(actions.callWaiter).toHaveBeenCalledWith(TOKEN, "¿Qué es apto celíaco?");
    const status = await screen.findByRole("status");
    expect(await within(status).findByText("Listo, el mozo ya viene.")).toBeInTheDocument();
    // Los avisos van por encima del panel del chat (z-50) y arriba de la pantalla.
    expect(status.parentElement).toHaveClass("z-[60]", "top-4");
    expect(within(chat).getByRole("button", { name: "Mozo en camino" })).toBeDisabled();

    await user.click(within(chat).getByRole("button", { name: "Cerrar chat" }));
    expect(status.parentElement).not.toHaveClass("top-4");
  });

  it("desde el chat, «Confirmar pedido» usa la misma acción que el carrito y refresca la mesa", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: "Le armé el pedido. ¿Lo confirma?",
          needsWaiter: false,
          order: { items: [{ productId: MUZZA, name: "Muzzarella", quantity: 2, unitPriceCents: 1200000 }] },
        }),
      ),
    );
    const actions = fakeActions();
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);

    await user.click(screen.getByRole("button", { name: "Pregúntele a Fuoco" }));
    const chat = screen.getByRole("dialog", { name: "Pregúntele a Fuoco" });
    await user.type(within(chat).getByRole("textbox", { name: "Su pregunta o pedido" }), "dos muzzas{Enter}");
    const card = await within(chat).findByRole("region", { name: "Pedido propuesto" });
    await user.click(within(card).getByRole("button", { name: "Confirmar pedido" }));

    expect(await within(chat).findByText("Listo, su pedido ya está en la cocina. Puede seguirlo en «Mi mesa».")).toBeInTheDocument();
    expect(actions.placeOrder).toHaveBeenCalledExactlyOnceWith({ token: TOKEN, items: [{ productId: MUZZA, quantity: 2 }] });
    // El estado devuelto por la acción se aplica como en el pedido normal.
    expect(screen.getByRole("button", { name: /Mi mesa/ })).toHaveTextContent("$ 24.000");
    expect(within(card).getByText("Pedido enviado")).toBeInTheDocument();
  });

  it("dos tarjetas del chat agregadas seguidas se suman sin pisarse", async () => {
    const reply = (quantity: number) =>
      new Response(
        JSON.stringify({
          answer: "Le preparé este pedido. ¿Lo confirma con el botón?",
          needsWaiter: false,
          order: { items: [{ productId: MUZZA, name: "Muzzarella", quantity, unitPriceCents: 1200000 }] },
        }),
      );
    vi.mocked(fetch).mockResolvedValueOnce(reply(2)).mockResolvedValueOnce(reply(3));
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={fakeActions()} />);

    await user.click(screen.getByRole("button", { name: "Pregúntele a Fuoco" }));
    const chat = screen.getByRole("dialog", { name: "Pregúntele a Fuoco" });
    const input = within(chat).getByRole("textbox", { name: "Su pregunta o pedido" });
    await user.type(input, "dos muzzas{Enter}");
    await within(chat).findByRole("region", { name: "Pedido propuesto" });
    await user.type(input, "tres muzzas más{Enter}");
    await waitFor(() => expect(within(chat).getAllByRole("region", { name: "Pedido propuesto" })).toHaveLength(2));

    const [first, second] = within(chat).getAllByRole("region", { name: "Pedido propuesto" });
    await user.click(within(first).getByRole("button", { name: "Agregar al carrito" }));
    await user.click(within(second).getByRole("button", { name: "Agregar al carrito" }));
    await user.click(within(chat).getByRole("button", { name: "Cerrar chat" }));

    expect(screen.getByRole("link", { name: "Ver pedido · 5 productos · $ 60.000" })).toBeInTheDocument();
  });

  it("desde el chat, «Agregar al carrito» suma las líneas al carrito existente para editarlas", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: "Le armé el pedido.",
          needsWaiter: false,
          order: {
            items: [
              { productId: MUZZA, name: "Muzzarella", quantity: 2, unitPriceCents: 1200000 },
              { productId: AGUA, name: "Agua sin gas", quantity: 1, unitPriceCents: 250000 },
            ],
          },
        }),
      ),
    );
    const actions = fakeActions();
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);

    await user.click(screen.getByRole("button", { name: "Agregar Muzzarella" }));
    await user.click(screen.getByRole("button", { name: "Pregúntele a Fuoco" }));
    const chat = screen.getByRole("dialog", { name: "Pregúntele a Fuoco" });
    await user.type(within(chat).getByRole("textbox", { name: "Su pregunta o pedido" }), "dos muzzas y un agua{Enter}");
    const card = await within(chat).findByRole("region", { name: "Pedido propuesto" });
    await user.click(within(card).getByRole("button", { name: "Agregar al carrito" }));
    await user.click(within(chat).getByRole("button", { name: "Cerrar chat" }));

    // 1 que ya estaba + 2 del chat, más el agua: 4 productos, $ 38.500.
    expect(screen.getByRole("link", { name: "Ver pedido · 4 productos · $ 38.500" })).toBeInTheDocument();
    expect(actions.placeOrder).not.toHaveBeenCalled();
  });

  it("arma el pedido, lo envía con las notas y pasa a «Mi mesa» con el total", async () => {
    const actions = fakeActions();
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);

    await user.click(screen.getByRole("button", { name: "Agregar Muzzarella" }));
    await user.click(screen.getAllByRole("button", { name: "Sumar Muzzarella" })[0]);
    expect(screen.getByRole("link", { name: "Ver pedido · 2 productos · $ 24.000" })).toHaveTextContent("$ 24.000");

    await user.type(screen.getByLabelText(/Aclaraciones para la cocina/), "Sin aceitunas");
    await user.click(screen.getByRole("button", { name: "Enviar pedido" }));

    expect(actions.placeOrder).toHaveBeenCalledWith({
      token: TOKEN,
      items: [{ productId: MUZZA, quantity: 2 }],
      notes: "Sin aceitunas",
    });
    // La región de avisos está siempre montada: se espera a que tenga el texto.
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("¡Pedido enviado a la cocina!"));
    expect(screen.getByTestId("table-total")).toHaveTextContent("$ 24.000");
    expect(screen.getByText("Recibido")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar pedido" })).not.toBeInTheDocument();
  });

  it("si un producto se agota al pedir, avisa y lo saca del carrito", async () => {
    const agotado: TableState = {
      ...baseState,
      products: baseState.products.map((p) => (p.id === MUZZA ? { ...p, available: false } : p)),
    };
    const actions = fakeActions({
      placeOrder: vi.fn(async () => ({ ok: false, message: "Nos quedamos sin Muzzarella.", state: agotado })),
    });
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);

    await user.click(screen.getByRole("button", { name: "Agregar Muzzarella" }));
    await user.click(screen.getByRole("button", { name: "Enviar pedido" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Muzzarella/);
    expect(screen.queryByRole("button", { name: "Enviar pedido" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("listitem", { name: "Muzzarella" })).getByText("Sin stock")).toBeInTheDocument();
  });

  it("llama al mozo y pide la cuenta con confirmación", async () => {
    const actions = fakeActions();
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={withOrder} actions={actions} />);

    await user.click(screen.getByRole("button", { name: /Mi mesa/ }));
    await user.click(screen.getByRole("button", { name: /Llamar al mozo/ }));
    expect(actions.callWaiter).toHaveBeenCalledWith(TOKEN);
    expect(await screen.findByRole("button", { name: /Mozo en camino/ })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Pedir la cuenta/ }));
    expect(screen.getByText(/Después no vas a poder sumar pedidos/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sí, pedir la cuenta" }));

    expect(actions.requestBill).toHaveBeenCalledWith(TOKEN);
    expect(await screen.findByText("Cuenta pedida: el mozo te la acerca enseguida.")).toBeInTheDocument();

    // Con la cuenta pedida la carta queda solo para mirar.
    await user.click(screen.getByRole("button", { name: "Pizzas" }));
    expect(screen.queryByRole("button", { name: "Agregar Muzzarella" })).not.toBeInTheDocument();
  });

  it("no deja pedir la cuenta sin consumos", async () => {
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={fakeActions()} />);
    await user.click(screen.getByRole("button", { name: /Mi mesa/ }));
    expect(screen.getByRole("button", { name: /Pedir la cuenta/ })).toBeDisabled();
    expect(screen.getByText(/Todavía no hicieron pedidos/)).toBeInTheDocument();
  });

  it("si el QR deja de ser válido muestra una pantalla clara", async () => {
    const actions = fakeActions({
      callWaiter: vi.fn(async () => ({ ok: false, message: "Este QR ya no es válido.", state: null, invalidTable: true })),
    });
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={withOrder} actions={actions} />);
    await user.click(screen.getByRole("button", { name: /Mi mesa/ }));
    await user.click(screen.getByRole("button", { name: /Llamar al mozo/ }));
    expect(await screen.findByRole("heading", { name: "Este QR ya no es válido" })).toBeInTheDocument();
  });

  it("si se corta la conexión muestra un error y no pierde el carrito", async () => {
    const actions = fakeActions({ placeOrder: vi.fn(async () => Promise.reject(new Error("offline"))) });
    const user = userEvent.setup();
    render(<TableApp token={TOKEN} initialState={baseState} actions={actions} />);
    await user.click(screen.getByRole("button", { name: "Agregar Muzzarella" }));
    await user.click(screen.getByRole("button", { name: "Enviar pedido" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/conexión/);
    // El aviso puede pintarse un instante antes de que termine la transición («Enviando…»).
    expect(await screen.findByRole("button", { name: "Enviar pedido" })).toBeEnabled();
  });

  describe("barra rápida de la carta", () => {
    it("desde Pizzas llama al mozo y pide la cuenta (con confirmación) sin cambiar de pestaña", async () => {
      const actions = fakeActions();
      const user = userEvent.setup();
      render(<TableApp token={TOKEN} initialState={withOrder} actions={actions} />);
      const pizzas = screen.getByRole("button", { name: "Pizzas" });
      expect(pizzas).toHaveAttribute("aria-pressed", "true");
      const bar = screen.getByRole("group", { name: "Servicio de la mesa" });

      await user.click(within(bar).getByRole("button", { name: "Llamar al mozo" }));
      expect(actions.callWaiter).toHaveBeenCalledWith(TOKEN);
      expect(await within(bar).findByRole("button", { name: "Mozo en camino" })).toBeDisabled();

      await user.click(within(bar).getByRole("button", { name: "Pedir la cuenta" }));
      const confirm = screen.getByRole("group", { name: "Confirmar pedido de cuenta" });
      expect(confirm).toHaveTextContent("¿Pedimos la cuenta por $ 24.000? Después no vas a poder sumar pedidos.");
      expect(within(confirm).getByRole("button", { name: "Todavía no" })).toHaveFocus();
      expect(actions.requestBill).not.toHaveBeenCalled();
      await user.click(within(confirm).getByRole("button", { name: "Sí, pedir la cuenta" }));

      expect(actions.requestBill).toHaveBeenCalledWith(TOKEN);
      expect(await within(bar).findByRole("button", { name: "Cuenta pedida" })).toBeDisabled();
      expect(pizzas).toHaveAttribute("aria-pressed", "true");
      // La carta queda solo para mirar.
      expect(screen.queryByRole("button", { name: "Agregar Muzzarella" })).not.toBeInTheDocument();
    });

    it("«Todavía no» cancela sin pedir la cuenta y devuelve el foco", async () => {
      const actions = fakeActions();
      const user = userEvent.setup();
      render(<TableApp token={TOKEN} initialState={withOrder} actions={actions} />);
      const bar = screen.getByRole("group", { name: "Servicio de la mesa" });

      await user.click(within(bar).getByRole("button", { name: "Pedir la cuenta" }));
      await user.click(screen.getByRole("button", { name: "Todavía no" }));
      expect(screen.queryByRole("group", { name: "Confirmar pedido de cuenta" })).not.toBeInTheDocument();
      expect(within(bar).getByRole("button", { name: "Pedir la cuenta" })).toHaveFocus();

      await user.keyboard("{Enter}");
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("group", { name: "Confirmar pedido de cuenta" })).not.toBeInTheDocument();
      expect(actions.requestBill).not.toHaveBeenCalled();
    });

    it("deshabilita «Pedir la cuenta» sin consumos y «Llamar al mozo» si ya viene", () => {
      const called: TableState = { ...withOrder, session: { ...withOrder.session!, waiterCalled: true } };
      const { unmount } = render(<TableApp token={TOKEN} initialState={baseState} actions={fakeActions()} />);
      const bar = screen.getByRole("group", { name: "Servicio de la mesa" });
      expect(within(bar).getByRole("button", { name: "Pedir la cuenta" })).toBeDisabled();
      expect(within(bar).getByRole("button", { name: "Llamar al mozo" })).toBeEnabled();
      unmount();

      render(<TableApp token={TOKEN} initialState={called} actions={fakeActions()} />);
      const calledBar = screen.getByRole("group", { name: "Servicio de la mesa" });
      expect(within(calledBar).getByRole("button", { name: "Mozo en camino" })).toBeDisabled();
      expect(within(calledBar).getByRole("button", { name: "Pedir la cuenta" })).toBeEnabled();
    });

    it("está en Bebidas y se oculta en «Mi mesa», que mantiene sus botones grandes sin duplicados", async () => {
      const user = userEvent.setup();
      render(<TableApp token={TOKEN} initialState={withOrder} actions={fakeActions()} />);

      await user.click(screen.getByRole("button", { name: "Bebidas" }));
      expect(screen.getByRole("group", { name: "Servicio de la mesa" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Mi mesa/ }));
      expect(screen.queryByRole("group", { name: "Servicio de la mesa" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: "Llamar al mozo" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Pedir la cuenta" })).toHaveLength(1);
    });

    it("la confirmación es un solo estado compartido entre la carta y «Mi mesa»", async () => {
      const user = userEvent.setup();
      render(<TableApp token={TOKEN} initialState={withOrder} actions={fakeActions()} />);
      await user.click(within(screen.getByRole("group", { name: "Servicio de la mesa" })).getByRole("button", { name: "Pedir la cuenta" }));
      await user.click(screen.getByRole("button", { name: /Mi mesa/ }));
      expect(screen.getAllByRole("group", { name: "Confirmar pedido de cuenta" })).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Pedir la cuenta" })).not.toBeInTheDocument();
    });

    it("si el mozo cobra con la confirmación abierta, no reaparece en la cuenta siguiente", async () => {
      const user = userEvent.setup();
      render(<TableApp token={TOKEN} initialState={withOrder} actions={fakeActions()} />);
      await user.click(within(screen.getByRole("group", { name: "Servicio de la mesa" })).getByRole("button", { name: "Pedir la cuenta" }));
      expect(screen.getByRole("group", { name: "Confirmar pedido de cuenta" })).toBeInTheDocument();

      // Llega un cambio por tiempo real: la mesa se cobró (sin cuenta abierta).
      const pushState = async (next: TableState) => {
        vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify(next), { status: 200 }));
        const refresh = vi.mocked(useLiveUpdates).mock.lastCall![1];
        await act(async () => {
          await refresh();
        });
      };
      await pushState({ ...withOrder, session: null });
      expect(screen.queryByRole("group", { name: "Confirmar pedido de cuenta" })).not.toBeInTheDocument();

      // Nuevos clientes: otra cuenta con su propio pedido.
      await pushState({
        ...withOrder,
        session: {
          ...withOrder.session!,
          totalCents: 1200000,
          orders: [{ ...withOrder.session!.orders[0], id: "77777777-7777-4777-8777-777777777777", totalCents: 1200000 }],
        },
      });
      expect(screen.queryByRole("group", { name: "Confirmar pedido de cuenta" })).not.toBeInTheDocument();
      expect(screen.queryByText(/¿Pedimos la cuenta por/)).not.toBeInTheDocument();
      expect(within(screen.getByRole("group", { name: "Servicio de la mesa" })).getByRole("button", { name: "Pedir la cuenta" })).toBeEnabled();
    });
  });
});
