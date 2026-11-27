import { describe, expect, it } from "vitest";

import { formatPrice, parsePriceToCents } from "@/lib/money";

describe("formatPrice", () => {
  it("formatea pesos argentinos sin decimales innecesarios", () => {
    expect(formatPrice(1250000)).toBe("$ 12.500");
    expect(formatPrice(0)).toBe("$ 0");
  });

  it("muestra centavos cuando los hay", () => {
    expect(formatPrice(1250050)).toBe("$ 12.500,5");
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
