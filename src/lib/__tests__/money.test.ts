import { describe, expect, it } from "vitest";

import { centsToInput, formatPrice, parsePriceToCents } from "@/lib/money";

describe("formatPrice", () => {
  it("formatea pesos argentinos sin decimales innecesarios", () => {
    expect(formatPrice(1250000)).toBe("$ 12.500");
    expect(formatPrice(0)).toBe("$ 0");
  });

  it("muestra centavos cuando los hay", () => {
    expect(formatPrice(1250050)).toBe("$ 12.500,50");
    expect(formatPrice(1)).toBe("$ 0,01");
  });
});

describe("centsToInput", () => {
  it.each([
    [1250000, "12500"],
    [1250050, "12500,50"],
    [1250005, "12500,05"],
    [1, "0,01"],
    [100, "1"],
  ])("%i → %s", (cents, text) => {
    expect(centsToInput(cents)).toBe(text);
  });

  it("es la inversa de parsePriceToCents", () => {
    for (const cents of [1, 99, 100, 101, 1250000, 1250050, 99999999, 100000000]) {
      expect(parsePriceToCents(centsToInput(cents))).toBe(cents);
    }
  });
});

describe("parsePriceToCents", () => {
  it.each([
    ["12500", 1250000],
    ["12.500", 1250000],
    ["$ 12.500", 1250000],
    ["12500,5", 1250050],
    ["12.500,05", 1250005],
    ["1", 100],
  ])("%s → %i centavos", (input, cents) => {
    expect(parsePriceToCents(input)).toBe(cents);
  });

  it.each(["", "abc", "12,5,0", "-100", "12.50", "1.2345", "12,505"])("rechaza %j", (input) => {
    expect(parsePriceToCents(input)).toBeNull();
  });
});
