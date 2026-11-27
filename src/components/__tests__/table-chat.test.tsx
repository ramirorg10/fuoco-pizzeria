import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TableChat } from "@/components/table/table-chat";
import { CHAT_MESSAGES } from "@/lib/chat/schema";

const TOKEN = "f0cc0de1a0e14b6f9a2c3d4e5f6a7b8c";

function mockReply(body: unknown, status = 200) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
  );
}

function setup(props: Partial<Parameters<typeof TableChat>[0]> = {}) {
  const onCallWaiter = vi.fn();
  const user = userEvent.setup();
  const utils = render(
    <TableChat token={TOKEN} waiterCalled={false} pending={false} raised={false} onCallWaiter={onCallWaiter} {...props} />,
  );
  return { ...utils, user, onCallWaiter };
}

async function openChat(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Preguntale a Fuoco" }));
  return screen.getByRole("dialog", { name: "Preguntale a Fuoco" });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TableChat", () => {
  it("se abre con el campo enfocado y se cierra con Escape devolviendo el foco", async () => {
    const { user } = setup();
    await openChat(user);
    expect(screen.getByRole("textbox", { name: "Tu pregunta sobre la carta" })).toHaveFocus();
    expect(screen.getByRole("list", { name: "Sugerencias" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Preguntale a Fuoco" })).toHaveFocus();
  });

  it("envía la pregunta, muestra «escribiendo…» y luego la respuesta, sin botón del mozo si no hace falta", async () => {
    let resolve!: (response: Response) => void;
    const fetchMock = vi.spyOn(globalThis, "fetch").mockReturnValue(new Promise((r) => (resolve = r)));
    const { user } = setup();
    await openChat(user);

    await user.type(screen.getByRole("textbox", { name: "Tu pregunta sobre la carta" }), "¿Qué pizza es vegetariana?");
    await user.click(screen.getByRole("button", { name: "Enviar pregunta" }));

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
    expect(screen.getByRole("textbox", { name: "Tu pregunta sobre la carta" })).toHaveValue("");

    resolve(new Response(JSON.stringify({ answer: "La Muzzarella y la Fugazzeta.", needsWaiter: false })));
    expect(await within(log).findByText("La Muzzarella y la Fugazzeta.")).toBeInTheDocument();
    expect(screen.queryByText("Fuoco está escribiendo…")).not.toBeInTheDocument();
    expect(within(log).queryByRole("button", { name: /mozo/i })).not.toBeInTheDocument();
  });

  it("manda el historial en las preguntas siguientes", async () => {
    const fetchMock = mockReply({ answer: "La Calabresa.", needsWaiter: false });
    const { user } = setup();
    await openChat(user);

    await user.click(screen.getByRole("button", { name: "¿Cuál pica?" }));
    await screen.findByText("La Calabresa.");
    await user.type(screen.getByRole("textbox", { name: "Tu pregunta sobre la carta" }), "¿Mucho?{Enter}");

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
    mockReply({ answer: "No lo sé con seguridad, mejor preguntale al mozo.", needsWaiter: true });
    const { user, onCallWaiter } = setup();
    await openChat(user);

    await user.click(screen.getByRole("button", { name: "¿Qué es apto celíaco?" }));
    await screen.findByText("No lo sé con seguridad, mejor preguntale al mozo.");
    await user.click(within(screen.getByRole("log")).getByRole("button", { name: "Llamar al mozo" }));
    expect(onCallWaiter).toHaveBeenCalledWith("¿Qué es apto celíaco?");
  });

  it("con el mozo ya llamado muestra «Mozo en camino» deshabilitado", async () => {
    mockReply({ answer: "Consultalo con el mozo.", needsWaiter: true });
    const { user, rerender, onCallWaiter } = setup();
    await openChat(user);
    await user.click(screen.getByRole("button", { name: "¿Cuál pica?" }));
    await screen.findByText("Consultalo con el mozo.");

    rerender(<TableChat token={TOKEN} waiterCalled pending={false} raised={false} onCallWaiter={onCallWaiter} />);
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
    expect(screen.getByRole("button", { name: "Enviar pregunta" })).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Tu pregunta sobre la carta" }), "   {Enter}");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
