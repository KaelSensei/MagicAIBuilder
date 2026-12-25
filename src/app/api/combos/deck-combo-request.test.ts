import { describe, expect, it } from "vitest";
import { deckComboQuerySchema } from "@/app/api/combos/deck-combo-request";
import { MAX_COMMANDERS } from "@/modules/combos";

describe("deckComboQuerySchema", () => {
  it("refuses more commanders than a deck can have", () => {
    const commanders = Array.from(
      { length: MAX_COMMANDERS + 1 },
      (_, i) => `Commander ${i}`
    );

    expect(
      deckComboQuerySchema.safeParse({ commanders, main: [] }).success
    ).toBe(false);
  });

  it("refuses a blank card name", () => {
    expect(
      deckComboQuerySchema.safeParse({ commanders: [], main: ["  "] }).success
    ).toBe(false);
  });
});
