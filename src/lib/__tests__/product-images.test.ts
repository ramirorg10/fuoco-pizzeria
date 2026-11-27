import { describe, expect, it } from "vitest";

import { normalizeProductName, productImage } from "@/lib/menu/product-images";

const SEED_PIZZAS = [
  "Muzzarella",
  "Napolitana",
  "Fugazzeta",
  "Calabresa",
  "Margherita",
  "Cuatro quesos",
  "Jamón y morrones",
  "Rúcula y crudo",
  "Muzzarella sin TACC",
];

describe("productImage", () => {
  it.each(SEED_PIZZAS)("la pizza del seed «%s» tiene foto de Unsplash y alt en español", (name) => {
    const image = productImage(name);
    expect(image).not.toBeNull();
    expect(image!.src).toMatch(/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?/);
    expect(image!.alt.length).toBeGreaterThan(10);
  });

  it("cada pizza tiene una foto distinta", () => {
    const sources = SEED_PIZZAS.map((name) => productImage(name)?.src);
    expect(new Set(sources).size).toBe(SEED_PIZZAS.length);
  });

  it("la pizza sin TACC tiene su propia foto, distinta de la Muzzarella común", () => {
    expect(normalizeProductName("Muzzarella sin TACC")).toBe("muzzarella sin tacc");
    expect(productImage("Muzzarella sin TACC")).toEqual({
      src: "https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=800&q=75",
      alt: "Pizza sin TACC con muzzarella, tomate fresco y albahaca",
    });
    expect(productImage("Muzzarella sin TACC")?.src).not.toBe(productImage("Muzzarella")?.src);
  });

  it("encuentra la foto aunque cambien tildes, mayúsculas o espacios", () => {
    const expected = productImage("Rúcula y crudo");
    expect(productImage("rucula y crudo")).toEqual(expected);
    expect(productImage("  RÚCULA   Y  CRUDO ")).toEqual(expected);
    expect(productImage("Jamon y Morrones")).toEqual(productImage("Jamón y morrones"));
  });

  it.each(["Agua sin gas", "Pizza de la casa", "", "muzza"])("devuelve null para un producto sin foto (%j)", (name) => {
    expect(productImage(name)).toBeNull();
  });
});

describe("normalizeProductName", () => {
  it("quita tildes y diéresis, pasa a minúsculas y colapsa espacios", () => {
    expect(normalizeProductName("  Pingüino   ÁÉÍÓÚ ñ ")).toBe("pinguino aeiou n");
  });
});
