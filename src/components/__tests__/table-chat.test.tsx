import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { TableActionResult } from "@/app/mesa/[token]/actions";
import { CHAT_TITLE, CHAT_UI_TEXT, TableChat } from "@/components/table/table-chat";
import { CHAT_MESSAGES, type ChatOrder } from "@/lib/chat/schema";

const TOKEN = "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c";
const MUZZA = "11111111-1111-4111-8111-111111111111";
const BIRRA = "44444444-4444-4444-8444-444444444444";
const INPUT = "Su pregunta o pedido";

const ORDER: ChatOrder = {
  items: [
    { productId: MUZZA, name: "Muzzarella", quantity: 2, unitPriceCents: 1200000 },
    { productId: BIRRA, name: "Cerveza artesanal", quantity: 1, unitPriceCents: 550000 },
  ],
};

function mockReply(body: unknown, status = 200) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
  );
}

type Props = Parameters<typeof TableChat>[0];

function setup(props: Partial<Props> = {}) {
  const onCallWaiter = vi.fn();
  const onConfirmOrder = vi.fn<Props["onConfirmOrder"]>(async () => ({ ok: true, message: "¡Pedido enviado a la cocina!", state: null }));
  const onAddToCart = vi.fn();
  const user = userEvent.setup();
  const all: Props = {
    token: TOKEN,
    waiterCalled: false,
    pending: false,
    raised: false,
    canOrder: true,
    onCallWaiter,
    onConfirmOrder,
    onAddToCart,
    ...props,
  };
  const utils = render(<TableChat {...all} />);
  return { ...utils, user, onCallWaiter, onConfirmOrder, onAddToCart, props: all };
}

async function openChat(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: CHAT_TITLE }));
  return screen.getByRole("dialog", { name: CHAT_TITLE });
}

async function askForOrder(user: ReturnType<typeof userEvent.setup>) {
  mockReply({ answer: "Le armé el pedido. ¿Lo confirma?", needsWaiter: false, order: ORDER });
  await openChat(user);
  await user.type(screen.getByRole("textbox", { name: INPUT }), "quiero 2 muzzarellas y una cerveza{Enter}");
  return screen.findByRole("region", { name: "Pedido propuesto" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TableChat", () => {
  it("el botón dice «Pregúntele a Fuoco»; se abre con el campo enfocado y se cierra con Escape devolviendo el foco", async () => {
    const { user } = setup();
    expect(CHAT_TITLE).toBe("Pregúntele a Fuoco");
    await openChat(user);
    expect(screen.getByRole("textbox", { name: INPUT })).toHaveFocus();
    expect(screen.getByRole("list", { name: "Sugerencias" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: CHAT_TITLE })).toHaveFocus();
  });

  it("envía la pregunta, muestra «escribiendo…» y luego la respuesta, sin botón del mozo si no hace falta", async () => {
    let resolve!: (response: Response) => void;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise((r) => (resolve = r)));
    const { user } = setup();
    await openChat(user);

    await user.type(screen.getByRole("textbox", { name: INPUT }), "¿Qué pizza es vegetariana?");
    await user.click(screen.getByRole("button", { name: "Enviar mensaje" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/mesa/${TOKEN}/chat`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ message: "¿Qué pizza es vegetariana?", history: [] }),
      }),
    );
    const log = screen.getByRole("log", { name: "Conversación" });
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(within(log).getByText("¿Qué pizza es vegetariana?")).toBeInTheDocument();
    expect(screen.getByText("Fuoco está escribiendo…")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: INPUT })).toHaveValue("");

    resolve(new Response(JSON.stringify({ answer: "La Muzzarella y la Fugazzeta.", needsWaiter: false })));
    expect(await within(log).findByText("La Muzzarella y la Fugazzeta.")).toBeInTheDocument();
    expect(screen.queryByText("Fuoco está escribiendo…")).not.toBeInTheDocument();
    expect(within(log).queryByRole("button", { name: /mozo/i })).not.toBeInTheDocument();
    expect(within(log).queryByRole("region", { name: "Pedido propuesto" })).not.toBeInTheDocument();
  });

  it("manda el historial en las preguntas siguientes", async () => {
    const fetchMock = mockReply({ answer: "La Calabresa.", needsWaiter: false });
    const { user } = setup();
    await openChat(user);

    await user.click(screen.getByRole("button", { name: "¿Cuál pica?" }));
    await screen.findByText("La Calabresa.");
    await user.type(screen.getByRole("textbox", { name: INPUT }), "¿Mucho?{Enter}");

    expect(fetchMock).toHaveBeenLastCalledWith(
      `/api/mesa/${TOKEN}/chat`,
      expect.objectContaining({
        body: JSON.stringify({
          message: "¿Mucho?",
          history: [
            { role: "user", text: "¿Cuál pica?" },
            { role: "assistant", text: "La Calabresa." },
          ],
        }),
      }),
    );
  });

  it("si el asistente no sabe, ofrece llamar al mozo con la pregunta como consulta", async () => {
    mockReply({ answer: "No lo sé con seguridad. Si desea, toque Llamar al mozo.", needsWaiter: true });
    const { user, onCallWaiter } = setup();
    await openChat(user);

    await user.click(screen.getByRole("button", { name: "¿Qué es apto celíaco?" }));
    await screen.findByText("No lo sé con seguridad. Si desea, toque Llamar al mozo.");
    await user.click(within(screen.getByRole("log")).getByRole("button", { name: "Llamar al mozo" }));
    expect(onCallWaiter).toHaveBeenCalledWith("¿Qué es apto celíaco?");
  });

  it("con el mozo ya llamado muestra «Mozo en camino» deshabilitado", async () => {
    mockReply({ answer: "Consúltelo con el mozo.", needsWaiter: true });
    const { user, rerender, props } = setup();
    await openChat(user);
    await user.click(screen.getByRole("button", { name: "¿Cuál pica?" }));
    await screen.findByText("Consúltelo con el mozo.");

    rerender(<TableChat {...props} waiterCalled />);
    expect(within(screen.getByRole("log")).getByRole("button", { name: "Mozo en camino" })).toBeDisabled();
  });

  it("si falla la red responde con un mensaje amable y ofrece al mozo", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const { user } = setup();
    await openChat(user);
    await user.click(screen.getByRole("button", { name: "¿Qué es vegetariano?" }));

    expect(await screen.findByText(CHAT_MESSAGES.fallback)).toBeInTheDocument();
    expect(within(screen.getByRole("log")).getByRole("button", { name: "Llamar al mozo" })).toBeEnabled();
  });

  it("no envía mensajes vacíos", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const { user } = setup();
    await openChat(user);
    expect(screen.getByRole("button", { name: "Enviar mensaje" })).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: INPUT }), "   {Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("TableChat: pedido desde el chat", () => {
  it("muestra la propuesta con cantidad × nombre, precio y total, sin enviar nada solo", async () => {
    const { user, onConfirmOrder, onAddToCart } = setup();
    const card = await askForOrder(user);

    const lines = within(card).getAllByRole("listitem");
    expect(lines[0]).toHaveTextContent("2 × Muzzarella");
    expect(lines[0]).toHaveTextContent("$ 24.000");
    expect(lines[1]).toHaveTextContent("1 × Cerveza artesanal");
    expect(lines[1]).toHaveTextContent("$ 5.500");
    expect(within(card).getByText("Total").parentElement).toHaveTextContent("$ 29.500");
    expect(within(card).getByRole("button", { name: "Confirmar pedido" })).toBeEnabled();
    expect(within(card).getByRole("button", { name: "Agregar al carrito" })).toBeEnabled();
    expect(onConfirmOrder).not.toHaveBeenCalled();
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  it("«Confirmar pedido» llama a la acción una sola vez con las líneas y no se puede reenviar", async () => {
    let finish!: (result: TableActionResult) => void;
    const onConfirmOrder = vi.fn<Props["onConfirmOrder"]>(() => new Promise((resolve) => (finish = resolve)));
    const { user } = setup({ onConfirmOrder });
    const card = await askForOrder(user);

    await user.click(within(card).getByRole("button", { name: "Confirmar pedido" }));
    const sending = within(card).getByRole("button", { name: "Enviando…" });
    expect(sending).toBeDisabled();
    await user.click(sending);
    expect(within(card).getByRole("button", { name: "Agregar al carrito" })).toBeDisabled();

    finish({ ok: true, message: "¡Pedido enviado a la cocina!", state: null });
    const log = screen.getByRole("log");
    expect(await within(log).findByText(CHAT_MESSAGES.orderSent)).toBeInTheDocument();
    expect(within(card).getByText(CHAT_UI_TEXT.sent)).toBeInTheDocument();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();

    expect(onConfirmOrder).toHaveBeenCalledTimes(1);
    expect(onConfirmOrder).toHaveBeenCalledWith([
      { productId: MUZZA, quantity: 2 },
      { productId: BIRRA, quantity: 1 },
    ]);
  });

  it("si la acción falla, muestra el error en el chat (de usted) y deja reintentar", async () => {
    const onConfirmOrder = vi
      .fn<Props["onConfirmOrder"]>()
      .mockResolvedValueOnce({
        ok: false,
        message: "Nos quedamos sin Muzzarella. Sacala del pedido o elegí otra.",
        state: null,
        error: "out_of_stock",
        productName: "Muzzarella",
      })
      .mockRejectedValueOnce(new Error("offline"));
    const { user } = setup({ onConfirmOrder });
    const card = await askForOrder(user);
    const log = screen.getByRole("log");

    await user.click(within(card).getByRole("button", { name: "Confirmar pedido" }));
    expect(await within(log).findByText("Nos quedamos sin Muzzarella. Si desea, pídame otra cosa.")).toBeInTheDocument();
    expect(within(log).queryByText(/Sacala|elegí/)).not.toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Confirmar pedido" }));
    expect(await within(log).findByText(CHAT_MESSAGES.orderFailed)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "Confirmar pedido" })).toBeEnabled();
    expect(onConfirmOrder).toHaveBeenCalledTimes(2);
  });

  it("«Agregar al carrito» pasa las líneas una sola vez y cierra la tarjeta", async () => {
    const { user, onAddToCart, onConfirmOrder } = setup();
    const card = await askForOrder(user);

    await user.click(within(card).getByRole("button", { name: "Agregar al carrito" }));
    expect(onAddToCart).toHaveBeenCalledExactlyOnceWith([
      { productId: MUZZA, quantity: 2 },
      { productId: BIRRA, quantity: 1 },
    ]);
    expect(within(card).getByText(CHAT_UI_TEXT.added)).toBeInTheDocument();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    expect(within(screen.getByRole("log")).getByText(CHAT_MESSAGES.orderAdded)).toBeInTheDocument();
    expect(onConfirmOrder).not.toHaveBeenCalled();
  });

  it("con la cuenta pedida la tarjeta no ofrece enviar", async () => {
    const { user, rerender, props } = setup();
    const card = await askForOrder(user);
    rerender(<TableChat {...props} canOrder={false} />);
    expect(within(card).queryByRole("button", { name: "Confirmar pedido" })).not.toBeInTheDocument();
    expect(within(card).getByText(CHAT_UI_TEXT.orderClosed)).toBeInTheDocument();
  });
});

describe("TableChat: trato de usted", () => {
  // Límites de palabra con Unicode: `\b` no reconoce letras con tilde.
  const VOSEO = /(?<!\p{L})(querés|tocá|podés|preguntale|pedile|escribí|probá|revisá|tenés|elegí|vos)(?!\p{L})/iu;

  it("la detección de voseo funciona con tildes", () => {
    expect("Si querés, tocá el botón").toMatch(VOSEO);
    expect("Preguntale al mozo").toMatch(VOSEO);
    expect("Si desea, toque el botón. Pregúntele al mozo.").not.toMatch(VOSEO);
  });

  it.each([
    ...Object.entries(CHAT_MESSAGES),
    ...Object.entries(CHAT_UI_TEXT),
    ["title", CHAT_TITLE],
  ])("el texto fijo %s no usa voseo", (_key, text) => {
    expect(text).not.toMatch(VOSEO);
  });

  it("lo que se ve en el chat abierto no usa voseo", async () => {
    const { user } = setup();
    const chat = await openChat(user);
    expect(chat.textContent).not.toMatch(VOSEO);
    expect(screen.getByRole("textbox", { name: INPUT })).toHaveAttribute("placeholder", CHAT_UI_TEXT.placeholder);
  });
});
