// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import { ADMIN_ID, DEMO_TOKEN, MOZO_ID, OUTSIDER_ID, as, createDatabase, one, productId, type Db } from "./harness";

type TableState = {
  table: { number: number };
  products: { id: string; name: string; available: boolean; priceCents: number; [key: string]: unknown }[];
  session: null | {
    status: string;
    totalCents: number;
    waiterCalled: boolean;
    orders: { id: string; status: string; totalCents: number; items: { name: string; quantity: number }[] }[];
  };
};

let db: Db;

/** Lo que puede ejecutar cualquier JWT autenticado (cada función vuelve a comprobar el rol dentro). */
const AUTHENTICATED_FUNCTIONS = [
  "adjust_stock",
  "attend_call",
  "call_waiter",
  "close_session",
  "delete_table",
  "get_table_state",
  "is_admin",
  "is_staff",
  "place_order",
  "request_bill",
  "rotate_table_token",
  "set_order_status",
  "staff_role",
  "table_tokens",
]; // 14

beforeEach(async () => {
  db = await createDatabase();
});

async function state(token = DEMO_TOKEN) {
  return as(db, "anon", async () =>
    (await one<{ s: TableState | null }>(db, "select public.get_table_state($1) as s", [token])).s,
  );
}

async function order(items: unknown, notes: string | null = null, token = DEMO_TOKEN) {
  return as(db, "anon", async () =>
    (
      await one<{ r: { ok: boolean; error?: string; productName?: string; orderId?: string; totalCents?: number } }>(
        db,
        "select public.place_order($1, $2::jsonb, $3) as r",
        [token, JSON.stringify(items), notes],
      )
    ).r,
  );
}

async function rpc(who: "anon" | string, sql: string, params: unknown[] = []) {
  return as(db, who, async () => (await one<{ r: unknown }>(db, `select ${sql} as r`, params)).r);
}

async function stock(name: string) {
  return (await one<{ stock: number | null }>(db, "select stock from public.products where name = $1", [name])).stock;
}

describe("cliente anónimo: carta", () => {
  it("devuelve la carta sin exponer el stock", async () => {
    const s = await state();
    expect(s?.table.number).toBe(1);
    expect(s?.products).toHaveLength(15);
    for (const product of s!.products) {
      expect(product).not.toHaveProperty("stock");
      expect(Object.keys(product).sort()).toEqual(
        ["allergens", "available", "category", "description", "dietary", "id", "name", "priceCents"].sort(),
      );
    }
    expect(s?.products.find((p) => p.name === "Rúcula y crudo")?.available).toBe(false);
    expect(s?.products.find((p) => p.name === "Muzzarella")?.available).toBe(true);
    expect(s?.session).toBeNull();
  });

  it.each(["", "abc", "F0CC0DE1A0E14B6F9A2C3D4E5F6A7B8C", "' or 1=1 --", "0".repeat(32)])(
    "un token inválido o inexistente (%j) no devuelve nada",
    async (token) => {
      expect(await state(token)).toBeNull();
    },
  );

  it("expone etiquetas y alérgenos de cada producto (sin stock)", async () => {
    const products = (await state())!.products;
    const byName = (name: string) => products.find((p) => p.name === name)!;
    expect(byName("Calabresa")).toMatchObject({ dietary: ["picante"], allergens: ["gluten", "lactosa"] });
    expect(byName("Fugazzeta").dietary).toEqual(["vegetariano"]);
    expect(byName("Agua sin gas")).toMatchObject({ dietary: ["sin_tacc", "vegano", "sin_lactosa"], allergens: [] });
    expect(byName("Jamón y morrones").dietary).toEqual([]);
    expect(byName("Muzzarella sin TACC")).toMatchObject({
      category: "pizza",
      available: true,
      dietary: ["sin_tacc", "vegetariano"],
      allergens: ["lactosa"],
    });
    const glutenFreePizzas = products.filter((p) => p.category === "pizza" && (p.dietary as string[]).includes("sin_tacc"));
    expect(glutenFreePizzas.map((p) => p.name)).toEqual(["Muzzarella sin TACC"]);
    // Cerveza y vino pueden clarificarse con productos animales: no se marcan veganos.
    expect(byName("Cerveza artesanal")).toMatchObject({ dietary: ["sin_lactosa"], allergens: ["gluten"] });
    expect(byName("Copa de vino tinto").dietary).not.toContain("vegano");
    for (const product of products) expect(product).not.toHaveProperty("stock");
  });

  it("la migración de la pizza sin TACC es idempotente: no la duplica si ya existe", async () => {
    const root = join(import.meta.dirname, "..", "..");
    await db.exec(readFileSync(join(root, "supabase/migrations/20261127040000_pizza_sin_tacc.sql"), "utf8"));
    const count = async () =>
      (await one<{ n: number }>(db, "select count(*)::int as n from public.products where name = 'Muzzarella sin TACC'")).n;
    expect(await count()).toBe(1);
    expect(await stock("Muzzarella sin TACC")).toBe(10);
  });

  it("no ve productos desactivados ni mesas desactivadas", async () => {
    await db.exec("update public.products set is_active = false where name = 'Muzzarella'");
    expect((await state())?.products.some((p) => p.name === "Muzzarella")).toBe(false);
    await db.exec("update public.dining_tables set is_active = false where number = 1");
    expect(await state()).toBeNull();
  });

  it("no puede leer ninguna tabla directamente", async () => {
    for (const table of ["products", "dining_tables", "orders", "order_items", "table_sessions", "waiter_calls", "staff"]) {
      await expect(as(db, "anon", () => db.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    }
  });

  it("no puede ejecutar las funciones internas de tiempo real", async () => {
    await expect(rpc("anon", "public.broadcast('staff')")).rejects.toThrow(/permission denied/);
    await expect(rpc(OUTSIDER_ID, "public.broadcast('staff')")).rejects.toThrow(/permission denied/);
  });

  it("ninguna función ejecutable por anon fuera de las 4 previstas", async () => {
    const { rows } = await db.query<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
      order by 1`);
    expect(rows.map((r) => r.proname)).toEqual(["call_waiter", "get_table_state", "place_order", "request_bill"]);
  });

  it("las funciones ejecutables por un usuario autenticado son exactamente las previstas", async () => {
    const { rows } = await db.query<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
      order by 1`);
    expect(rows.map((r) => r.proname)).toEqual(AUTHENTICATED_FUNCTIONS);
  });

  it("no puede ejecutar funciones del personal", async () => {
    const id = await productId(db, "Muzzarella");
    await expect(rpc("anon", "public.adjust_stock($1, 5)", [id])).rejects.toThrow(/permission denied/);
    await expect(rpc("anon", "public.is_admin()")).rejects.toThrow(/permission denied/);
  });
});

describe("cliente anónimo: pedidos", () => {
  it("crea el pedido, abre la mesa, descuenta stock y acumula el total", async () => {
    const muzza = await productId(db, "Muzzarella");
    const agua = await productId(db, "Agua sin gas");

    const first = await order([{ productId: muzza, quantity: 2 }, { productId: agua, quantity: 1 }], "  Sin aceitunas  ");
    expect(first).toMatchObject({ ok: true, totalCents: 2 * 1200000 + 250000 });
    expect(await stock("Muzzarella")).toBe(28);
    expect(await stock("Agua sin gas")).toBeNull();

    const second = await order([{ productId: muzza, quantity: 1 }]);
    expect(second.ok).toBe(true);

    const s = await state();
    expect(s?.session?.status).toBe("open");
    expect(s?.session?.orders).toHaveLength(2);
    expect(s?.session?.orders[0].items).toEqual([
      { name: "Agua sin gas", quantity: 1, unitPriceCents: 250000 },
      { name: "Muzzarella", quantity: 2, unitPriceCents: 1200000 },
    ]);
    expect(s?.session?.totalCents).toBe(3 * 1200000 + 250000);
    const notes = await one<{ notes: string }>(db, "select notes from public.orders where id = $1", [first.orderId]);
    expect(notes.notes).toBe("Sin aceitunas");
  });

  it("agrupa líneas repetidas del mismo producto", async () => {
    const muzza = await productId(db, "Muzzarella");
    const r = await order([{ productId: muzza, quantity: 1 }, { productId: muzza, quantity: 2 }]);
    expect(r.ok).toBe(true);
    expect(await stock("Muzzarella")).toBe(27);
  });

  it("rechaza productos agotados indicando cuál, sin revelar cuántos quedan", async () => {
    const rucula = await productId(db, "Rúcula y crudo");
    expect(await order([{ productId: rucula, quantity: 1 }])).toEqual({
      ok: false,
      error: "out_of_stock",
      productName: "Rúcula y crudo",
    });
  });

  it("si piden más de lo que hay no descuenta nada (todo o nada)", async () => {
    await db.exec("update public.products set stock = 2 where name = 'Calabresa'");
    const calabresa = await productId(db, "Calabresa");
    const muzza = await productId(db, "Muzzarella");
    const r = await order([{ productId: muzza, quantity: 1 }, { productId: calabresa, quantity: 3 }]);
    expect(r).toMatchObject({ ok: false, error: "out_of_stock", productName: "Calabresa" });
    expect(await stock("Calabresa")).toBe(2);
    expect(await stock("Muzzarella")).toBe(30);
    expect((await state())?.session).toBeNull();
  });

  it("al vender la última unidad el producto pasa a «sin stock»", async () => {
    await db.exec("update public.products set stock = 1 where name = 'Fugazzeta'");
    const fuga = await productId(db, "Fugazzeta");
    expect((await order([{ productId: fuga, quantity: 1 }])).ok).toBe(true);
    expect((await state())?.products.find((p) => p.name === "Fugazzeta")?.available).toBe(false);
  });

  it.each([
    ["vacío", []],
    ["no es lista", { productId: "x" }],
    ["cantidad 0", [{ productId: "00000000-0000-4000-8000-000000000001", quantity: 0 }]],
    ["cantidad 21", [{ productId: "00000000-0000-4000-8000-000000000001", quantity: 21 }]],
    ["cantidad decimal", [{ productId: "00000000-0000-4000-8000-000000000001", quantity: 1.5 }]],
    ["cantidad texto", [{ productId: "00000000-0000-4000-8000-000000000001", quantity: "2" }]],
    ["id no uuid", [{ productId: "pizza", quantity: 1 }]],
    ["31 líneas", Array.from({ length: 31 }, () => ({ productId: "00000000-0000-4000-8000-000000000001", quantity: 1 }))],
  ])("rechaza un pedido inválido: %s", async (_label, items) => {
    expect(await order(items)).toMatchObject({ ok: false, error: "invalid_items" });
  });

  it("rechaza la suma de líneas repetidas por encima de 20", async () => {
    const muzza = await productId(db, "Muzzarella");
    const r = await order([{ productId: muzza, quantity: 15 }, { productId: muzza, quantity: 10 }]);
    expect(r).toMatchObject({ ok: false, error: "invalid_items" });
  });

  it("rechaza notas de más de 280 caracteres", async () => {
    const muzza = await productId(db, "Muzzarella");
    expect(await order([{ productId: muzza, quantity: 1 }], "x".repeat(281))).toMatchObject({ error: "invalid_items" });
  });

  it("rechaza productos inexistentes o desactivados", async () => {
    expect(await order([{ productId: "00000000-0000-4000-8000-000000000001", quantity: 1 }])).toMatchObject({
      ok: false,
      error: "unavailable",
    });
    await db.exec("update public.products set is_active = false where name = 'Margherita'");
    const marg = await productId(db, "Margherita");
    expect(await order([{ productId: marg, quantity: 1 }])).toMatchObject({ error: "unavailable", productName: "Margherita" });
  });

  it("rechaza tokens inválidos", async () => {
    const muzza = await productId(db, "Muzzarella");
    expect(await order([{ productId: muzza, quantity: 1 }], null, "1".repeat(32))).toEqual({ ok: false, error: "invalid_table" });
  });
});

describe("cliente anónimo: mozo y cuenta", () => {
  it("llamar al mozo es idempotente mientras no lo atienden", async () => {
    expect(await rpc("anon", "public.call_waiter($1)", [DEMO_TOKEN])).toBe("ok");
    expect(await rpc("anon", "public.call_waiter($1)", [DEMO_TOKEN])).toBe("already_called");
    expect((await state())?.session?.waiterCalled).toBe(true);

    const call = await one<{ id: string }>(db, "select id from public.waiter_calls");
    await rpc(MOZO_ID, "public.attend_call($1)", [call.id]);
    expect((await state())?.session?.waiterCalled).toBe(false);
    expect(await rpc("anon", "public.call_waiter($1)", [DEMO_TOKEN])).toBe("ok");
  });

  it("la consulta para el mozo queda guardada y se actualiza si ya había un llamado", async () => {
    expect(await rpc("anon", "public.call_waiter($1, $2)", [DEMO_TOKEN, "  ¿La fugazzeta es apta celíaco?  "])).toBe("ok");
    const note = async () => (await one<{ note: string | null }>(db, "select note from public.waiter_calls")).note;
    expect(await note()).toBe("¿La fugazzeta es apta celíaco?");
    expect(await rpc("anon", "public.call_waiter($1, $2)", [DEMO_TOKEN, "¿Y la calabresa pica mucho?"])).toBe(
      "already_called",
    );
    expect(await note()).toBe("¿Y la calabresa pica mucho?");
    // Sin consulta no se borra la que ya había.
    expect(await rpc("anon", "public.call_waiter($1)", [DEMO_TOKEN])).toBe("already_called");
    expect(await note()).toBe("¿Y la calabresa pica mucho?");
  });

  it("una consulta vacía se guarda como llamado sin nota", async () => {
    expect(await rpc("anon", "public.call_waiter($1, $2)", [DEMO_TOKEN, "   "])).toBe("ok");
    expect((await one<{ note: string | null }>(db, "select note from public.waiter_calls")).note).toBeNull();
  });

  it("rechaza consultas de más de 300 caracteres", async () => {
    await expect(rpc("anon", "public.call_waiter($1, $2)", [DEMO_TOKEN, "a".repeat(301)])).rejects.toThrow(
      /Consulta demasiado larga/,
    );
    expect(await rpc("anon", "public.call_waiter($1, $2)", [DEMO_TOKEN, "a".repeat(300)])).toBe("ok");
    await expect(
      db.query("update public.waiter_calls set note = $1", ["b".repeat(301)]),
    ).rejects.toThrow(/waiter_calls_note_valid/);
  });

  it("no se puede pedir la cuenta sin consumo", async () => {
    expect(await rpc("anon", "public.request_bill($1)", [DEMO_TOKEN])).toBe("nothing_to_pay");
  });

  it("pedir la cuenta bloquea nuevos pedidos y avisa al personal", async () => {
    const muzza = await productId(db, "Muzzarella");
    await order([{ productId: muzza, quantity: 1 }]);
    expect(await rpc("anon", "public.request_bill($1)", [DEMO_TOKEN])).toBe("ok");
    expect(await rpc("anon", "public.request_bill($1)", [DEMO_TOKEN])).toBe("already_requested");
    expect((await state())?.session?.status).toBe("bill_requested");
    expect(await order([{ productId: muzza, quantity: 1 }])).toEqual({ ok: false, error: "bill_requested" });

    const calls = await db.query<{ kind: string }>("select kind from public.waiter_calls where attended_at is null");
    expect(calls.rows).toEqual([{ kind: "bill" }]);
  });
});

describe("personal", () => {
  async function placeAndGetOrder() {
    const muzza = await productId(db, "Muzzarella");
    const r = await order([{ productId: muzza, quantity: 3 }]);
    return r.orderId!;
  }

  it("el mozo avanza el pedido por los estados válidos", async () => {
    const id = await placeAndGetOrder();
    await rpc(MOZO_ID, "public.set_order_status($1, 'preparing')", [id]);
    await rpc(MOZO_ID, "public.set_order_status($1, 'delivered')", [id]);
    expect((await state())?.session?.orders[0].status).toBe("delivered");
  });

  it.each([
    ["received", "delivered"],
    ["received", "received"],
  ])("rechaza la transición %s → %s", async (_from, to) => {
    const id = await placeAndGetOrder();
    await expect(rpc(MOZO_ID, `public.set_order_status($1, '${to}')`, [id])).rejects.toThrow(/Transición no permitida/);
  });

  it("no se puede cancelar un pedido entregado", async () => {
    const id = await placeAndGetOrder();
    await rpc(MOZO_ID, "public.set_order_status($1, 'preparing')", [id]);
    await rpc(MOZO_ID, "public.set_order_status($1, 'delivered')", [id]);
    await expect(rpc(MOZO_ID, "public.set_order_status($1, 'cancelled')", [id])).rejects.toThrow(/Transición/);
  });

  it("cancelar devuelve el stock y descuenta el pedido del total", async () => {
    const id = await placeAndGetOrder();
    expect(await stock("Muzzarella")).toBe(27);
    await rpc(MOZO_ID, "public.set_order_status($1, 'cancelled')", [id]);
    expect(await stock("Muzzarella")).toBe(30);
    expect((await state())?.session?.totalCents).toBe(0);
  });

  it("un usuario autenticado que no es personal no puede hacer nada", async () => {
    const id = await placeAndGetOrder();
    await expect(rpc(OUTSIDER_ID, "public.set_order_status($1, 'preparing')", [id])).rejects.toThrow(/No autorizado/);
    const visible = await as(db, OUTSIDER_ID, () => db.query("select * from public.orders"));
    expect(visible.rows).toHaveLength(0);
    const products = await as(db, OUTSIDER_ID, () => db.query("select * from public.products"));
    expect(products.rows).toHaveLength(0);
  });

  it("cobrar exige pedidos entregados o cancelados y libera la mesa", async () => {
    const id = await placeAndGetOrder();
    await rpc("anon", "public.request_bill($1)", [DEMO_TOKEN]);
    const session = await one<{ id: string }>(db, "select id from public.table_sessions");

    await expect(rpc(MOZO_ID, "public.close_session($1)", [session.id])).rejects.toThrow(/sin entregar/);

    await rpc(MOZO_ID, "public.set_order_status($1, 'preparing')", [id]);
    await rpc(MOZO_ID, "public.set_order_status($1, 'delivered')", [id]);
    await rpc(MOZO_ID, "public.close_session($1)", [session.id]);

    expect((await state())?.session).toBeNull();
    const pending = await one<{ n: number }>(db, "select count(*)::int n from public.waiter_calls where attended_at is null");
    expect(pending.n).toBe(0);
    await expect(rpc(MOZO_ID, "public.close_session($1)", [session.id])).rejects.toThrow(/no tiene una cuenta abierta/);

    // La mesa puede volver a pedir y empieza de cero.
    const muzza = await productId(db, "Muzzarella");
    await order([{ productId: muzza, quantity: 1 }]);
    expect((await state())?.session?.totalCents).toBe(1200000);
  });
});

describe("administración", () => {
  it("solo admin ajusta stock, sin bajar de 0", async () => {
    const id = await productId(db, "Calabresa");
    expect(await rpc(ADMIN_ID, "public.adjust_stock($1, 5)", [id])).toBe(17);
    expect(await rpc(ADMIN_ID, "public.adjust_stock($1, -100)", [id])).toBe(0);
    await expect(rpc(ADMIN_ID, "public.adjust_stock($1, 0)", [id])).rejects.toThrow(/Ajuste no válido/);
    await expect(rpc(MOZO_ID, "public.adjust_stock($1, 5)", [id])).rejects.toThrow(/No autorizado/);
  });

  it("no ajusta con +/− un producto sin control de stock", async () => {
    const agua = await productId(db, "Agua sin gas");
    await expect(rpc(ADMIN_ID, "public.adjust_stock($1, -1)", [agua])).rejects.toThrow(/sin control de stock/);
    expect(await stock("Agua sin gas")).toBeNull();
    await expect(rpc(ADMIN_ID, "public.adjust_stock($1, 1)", ["00000000-0000-4000-8000-000000000001"])).rejects.toThrow(
      /no encontrado/,
    );
  });

  it("no se puede deshabilitar una mesa con la cuenta abierta", async () => {
    const muzza = await productId(db, "Muzzarella");
    await order([{ productId: muzza, quantity: 1 }]);
    await expect(
      as(db, ADMIN_ID, () => db.query("update public.dining_tables set is_active = false where number = 1")),
    ).rejects.toThrow(/cuenta abierta/);
    await as(db, ADMIN_ID, () => db.query("update public.dining_tables set is_active = false where number = 2"));
  });

  it("el mozo no ve los tokens de los QR; el admin sí, por función", async () => {
    await expect(as(db, MOZO_ID, () => db.query("select token from public.dining_tables"))).rejects.toThrow(
      /permission denied/,
    );
    const visible = await as(db, MOZO_ID, () => db.query("select id, number from public.dining_tables"));
    expect(visible.rows).toHaveLength(10);
    await expect(rpc(MOZO_ID, "(select count(*) from public.table_tokens())")).rejects.toThrow(/No autorizado/);
    const tokens = await as(db, ADMIN_ID, () => db.query<{ token: string }>("select token from public.table_tokens()"));
    expect(tokens.rows).toContainEqual({ token: DEMO_TOKEN });
  });

  it("admin edita la carta; el mozo no", async () => {
    await as(db, ADMIN_ID, () => db.query("update public.products set stock = 50 where name = 'Napolitana'"));
    expect(await stock("Napolitana")).toBe(50);
    const result = await as(db, MOZO_ID, () => db.query("update public.products set stock = 0 where name = 'Napolitana'"));
    expect(result.affectedRows).toBe(0);
    expect(await stock("Napolitana")).toBe(50);
  });

  it("solo admin edita etiquetas y alérgenos; valores desconocidos se rechazan", async () => {
    const tags = async () =>
      one<{ dietary: string[]; allergens: string[] }>(
        db,
        "select dietary, allergens from public.products where name = 'Napolitana'",
      );
    await as(db, ADMIN_ID, () =>
      db.query("update public.products set dietary = array['vegetariano','picante'], allergens = array['gluten'] where name = 'Napolitana'"),
    );
    expect(await tags()).toEqual({ dietary: ["vegetariano", "picante"], allergens: ["gluten"] });

    const result = await as(db, MOZO_ID, () =>
      db.query("update public.products set dietary = array['sin_tacc'] where name = 'Napolitana'"),
    );
    expect(result.affectedRows).toBe(0);
    await expect(
      as(db, "anon", () => db.query("update public.products set dietary = array['sin_tacc'] where name = 'Napolitana'")),
    ).rejects.toThrow(/permission denied/);
    expect((await tags()).dietary).toEqual(["vegetariano", "picante"]);

    await expect(
      as(db, ADMIN_ID, () => db.query("update public.products set dietary = array['keto'] where name = 'Napolitana'")),
    ).rejects.toThrow(/products_dietary_valid/);
    await expect(
      as(db, ADMIN_ID, () => db.query("update public.products set allergens = array['polen'] where name = 'Napolitana'")),
    ).rejects.toThrow(/products_allergens_valid/);
  });

  it("admin edita los lugares de una mesa; el mozo no; fuera de rango se rechaza", async () => {
    const seats = async () =>
      (await one<{ seats: number }>(db, "select seats from public.dining_tables where number = 1")).seats;
    const table = await one<{ id: string }>(db, "select id from public.dining_tables where number = 1");

    const updated = await as(db, ADMIN_ID, () =>
      db.query<{ number: number }>("update public.dining_tables set seats = 6 where id = $1 returning number", [table.id]),
    );
    expect(updated.rows).toEqual([{ number: 1 }]);
    expect(await seats()).toBe(6);

    const byWaiter = await as(db, MOZO_ID, () => db.query("update public.dining_tables set seats = 2 where id = $1", [table.id]));
    expect(byWaiter.affectedRows).toBe(0);
    await expect(
      as(db, OUTSIDER_ID, () => db.query("update public.dining_tables set seats = 2 where id = $1", [table.id])),
    ).resolves.toMatchObject({ affectedRows: 0 });
    await expect(as(db, "anon", () => db.query("update public.dining_tables set seats = 2"))).rejects.toThrow(
      /permission denied/,
    );
    expect(await seats()).toBe(6);

    for (const bad of [0, 31]) {
      await expect(
        as(db, ADMIN_ID, () => db.query("update public.dining_tables set seats = $1 where id = $2", [bad, table.id])),
      ).rejects.toThrow(/check constraint/);
    }
    expect(await seats()).toBe(6);
  });

  it("admin elimina una mesa libre y con ella su historial cobrado", async () => {
    const muzza = await productId(db, "Muzzarella");
    expect((await order([{ productId: muzza, quantity: 1 }])).ok).toBe(true);
    const table = await one<{ id: string }>(db, "select id from public.dining_tables where number = 1");
    const session = await one<{ id: string }>(db, "select id from public.table_sessions where table_id = $1", [table.id]);
    await db.exec(`update public.orders set status = 'delivered' where table_id = '${table.id}'`);
    await rpc(MOZO_ID, "public.close_session($1)", [session.id]);

    await rpc(ADMIN_ID, "public.delete_table($1)", [table.id]);

    const count = async (sql: string) => Number((await one<{ n: number }>(db, sql, [table.id])).n);
    expect(await count("select count(*) as n from public.dining_tables where id = $1")).toBe(0);
    expect(await count("select count(*) as n from public.table_sessions where table_id = $1")).toBe(0);
    expect(await count("select count(*) as n from public.orders where table_id = $1")).toBe(0);
    expect(await count("select count(*) as n from public.waiter_calls where table_id = $1")).toBe(0);
    expect(await state()).toBeNull();
    // El stock vendido no vuelve: borrar el historial no es cancelar pedidos.
    expect(await stock("Muzzarella")).toBe(29);
  });

  it("solo admin elimina mesas, y nunca con la cuenta abierta ni por delete directo", async () => {
    const table = await one<{ id: string }>(db, "select id from public.dining_tables where number = 2");
    await expect(rpc(MOZO_ID, "public.delete_table($1)", [table.id])).rejects.toThrow(/No autorizado/);
    await expect(rpc(OUTSIDER_ID, "public.delete_table($1)", [table.id])).rejects.toThrow(/No autorizado/);
    await expect(rpc("anon", "public.delete_table($1)", [table.id])).rejects.toThrow(/permission denied/);
    await expect(
      as(db, ADMIN_ID, () => db.query("delete from public.dining_tables where id = $1", [table.id])),
    ).rejects.toThrow(/permission denied/);
    expect((await one<{ n: number }>(db, "select count(*) as n from public.dining_tables where id = $1", [table.id])).n).toBe(1);

    const muzza = await productId(db, "Muzzarella");
    await order([{ productId: muzza, quantity: 1 }]);
    const busy = await one<{ id: string }>(db, "select id from public.dining_tables where number = 1");
    await expect(rpc(ADMIN_ID, "public.delete_table($1)", [busy.id])).rejects.toThrow(/cuenta abierta/);
    expect((await state())?.table.number).toBe(1);

    await expect(rpc(ADMIN_ID, "public.delete_table($1)", ["00000000-0000-4000-8000-000000000001"])).rejects.toThrow(
      /Mesa no encontrada/,
    );
  });

  it("nadie cambia el token de una mesa por update directo", async () => {
    await expect(
      as(db, ADMIN_ID, () => db.query("update public.dining_tables set token = repeat('a', 32) where number = 1")),
    ).rejects.toThrow(/permission denied/);
  });

  it("regenerar el QR invalida el anterior", async () => {
    const table = await one<{ id: string }>(db, "select id from public.dining_tables where number = 1");
    const fresh = (await rpc(ADMIN_ID, "public.rotate_table_token($1)", [table.id])) as string;
    expect(fresh).toMatch(/^[0-9a-f]{32}$/);
    expect(await state()).toBeNull();
    expect((await state(fresh))?.table.number).toBe(1);
    await expect(rpc(MOZO_ID, "public.rotate_table_token($1)", [table.id])).rejects.toThrow(/No autorizado/);
  });
});

describe("tiempo real", () => {
  it("un pedido avisa a la mesa y al personal; el stock avisa a la carta", async () => {
    await db.exec("truncate realtime.sent");
    const muzza = await productId(db, "Muzzarella");
    await order([{ productId: muzza, quantity: 1 }]);
    const topics = (await db.query<{ topic: string }>("select distinct topic from realtime.sent")).rows.map((r) => r.topic);
    expect(topics).toEqual(expect.arrayContaining([`table:${DEMO_TOKEN}`, "staff", "menu"]));
  });

  it("si Realtime falla, la escritura sigue funcionando", async () => {
    await db.exec(
      "create or replace function realtime.send(payload jsonb, event text, topic text, private boolean) returns void language plpgsql as $$ begin raise exception 'caído'; end $$;",
    );
    const muzza = await productId(db, "Muzzarella");
    expect((await order([{ productId: muzza, quantity: 1 }])).ok).toBe(true);
  });
});
