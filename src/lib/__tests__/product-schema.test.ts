import { describe, expect, it } from "vitest";

import { zodFieldErrors } from "@/lib/auth/schema";
import {
  SEATS_MAX,
  SEATS_MIN,
  productFormSchema,
  readProductForm,
  stockDeltaSchema,
  tableFormSchema,
  tableSeatsSchema,
} from "@/lib/menu/product-schema";

function form(entries: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

const valid = { name: " Fugazzeta ", description: "Con cebolla", category: "pizza", price: "15.500", stock: "12", position: "3", is_active: "on" };

describe("productFormSchema", () => {
  it("normaliza un producto válido", () => {
    const { input } = readProductForm(form(valid));
    expect(productFormSchema.parse(input)).toEqual({
      name: "Fugazzeta",
      description: "Con cebolla",
      category: "pizza",
      price: 1550000,
      stock: 12,
      position: 3,
      is_active: true,
      dietary: [],
      allergens: [],
    });
  });

  it("lee las etiquetas y alérgenos marcados, sin duplicados y en orden canónico", () => {
    const data = form(valid);
    for (const tag of ["picante", "vegetariano", "picante"]) data.append("dietary", tag);
    for (const allergen of ["lactosa", "gluten"]) data.append("allergens", allergen);
    const { raw, input } = readProductForm(data);
    expect(raw.dietary).toBe("picante,vegetariano,picante");
    const parsed = productFormSchema.parse(input);
    expect(parsed.dietary).toEqual(["vegetariano", "picante"]);
    expect(parsed.allergens).toEqual(["gluten", "lactosa"]);
  });

  it("rechaza etiquetas o alérgenos que no existen", () => {
    const data = form(valid);
    data.append("dietary", "sin_gluten");
    data.append("allergens", "'; drop table products; --");
    const result = productFormSchema.safeParse(readProductForm(data).input);
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = zodFieldErrors(result.error);
      expect(errors.dietary).toBe("Etiqueta no válida");
      expect(errors.allergens).toBe("Alérgeno no válido");
    }
  });

  it("stock vacío significa sin control y el checkbox ausente es false", () => {
    const { raw, input } = readProductForm(form({ ...valid, stock: "", position: "", is_active: "" }));
    const parsed = productFormSchema.parse({ ...input, is_active: false });
    expect(parsed.stock).toBeNull();
    expect(parsed.position).toBe(0);
    expect(raw.is_active).toBe("");
  });

  it.each([
    [{ name: "" }, "name", "obligatorio"],
    [{ name: "x".repeat(81) }, "name", "80"],
    [{ price: "gratis" }, "price", "precio válido"],
    [{ price: "0" }, "price", "precio válido"],
    [{ stock: "-1" }, "stock", "número entero"],
    [{ stock: "2.5" }, "stock", "número entero"],
    [{ stock: "100001" }, "stock", "entre 0 y 100000"],
    [{ category: "postre" }, "category", "categoría"],
    [{ description: "x".repeat(241) }, "description", "240"],
  ])("rechaza %j", (override, field, fragment) => {
    const { input } = readProductForm(form({ ...valid, ...override }));
    const result = productFormSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(zodFieldErrors(result.error)[field]).toContain(fragment);
  });
});

describe("tableFormSchema", () => {
  it("exige número y pone 4 lugares por defecto", () => {
    expect(tableFormSchema.parse({ number: "7", seats: "" })).toEqual({ number: 7, seats: 4 });
    expect(tableFormSchema.safeParse({ number: "", seats: "4" }).success).toBe(false);
    expect(tableFormSchema.safeParse({ number: "1000", seats: "4" }).success).toBe(false);
    expect(tableFormSchema.safeParse({ number: "5", seats: "31" }).success).toBe(false);
  });
});

describe("tableSeatsSchema", () => {
  const TABLE_ID = "55555555-5555-4555-8555-555555555555";

  it("acepta los lugares dentro del rango, incluidos los extremos, y recorta espacios", () => {
    expect(tableSeatsSchema.parse({ tableId: TABLE_ID, seats: " 6 " })).toEqual({ tableId: TABLE_ID, seats: 6 });
    expect(tableSeatsSchema.parse({ tableId: TABLE_ID, seats: String(SEATS_MIN) }).seats).toBe(1);
    expect(tableSeatsSchema.parse({ tableId: TABLE_ID, seats: String(SEATS_MAX) }).seats).toBe(30);
  });

  it("usa el mismo rango que el alta de mesas", () => {
    for (const seats of ["0", "31"]) {
      expect(tableFormSchema.safeParse({ number: "1", seats }).success).toBe(false);
      expect(tableSeatsSchema.safeParse({ tableId: TABLE_ID, seats }).success).toBe(false);
    }
  });

  it.each([
    ["", "Indicá cuántos lugares"],
    ["0", "entre 1 y 30"],
    ["31", "entre 1 y 30"],
    ["-2", "número entero"],
    ["2.5", "número entero"],
    ["cuatro", "número entero"],
  ])("rechaza los lugares %j", (seats, fragment) => {
    const result = tableSeatsSchema.safeParse({ tableId: TABLE_ID, seats });
    expect(result.success).toBe(false);
    if (!result.success) expect(zodFieldErrors(result.error).seats).toContain(fragment);
  });

  it.each(["", "abc", "1", "' or 1=1 --", `${TABLE_ID}x`])("rechaza un id de mesa no válido (%j)", (tableId) => {
    const result = tableSeatsSchema.safeParse({ tableId, seats: "4" });
    expect(result.success).toBe(false);
    if (!result.success) expect(zodFieldErrors(result.error).tableId).toBe("Mesa no válida");
  });
});

describe("stockDeltaSchema", () => {
  it("acepta ajustes enteros distintos de 0 dentro del rango", () => {
    expect(stockDeltaSchema.safeParse(10).success).toBe(true);
    expect(stockDeltaSchema.safeParse(-1).success).toBe(true);
    for (const bad of [0, 1.5, 1001, -1001]) expect(stockDeltaSchema.safeParse(bad).success).toBe(false);
  });
});
