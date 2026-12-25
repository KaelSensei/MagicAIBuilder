import { describe, expect, it } from "vitest";
import {
  deckComboQueryKey,
  normalizeDeckComboQuery,
} from "@/modules/combos/domain/deck-query";

describe("normalizeDeckComboQuery", () => {
  it("gives the same key to lists that differ only in order, case or spacing", () => {
    const a = normalizeDeckComboQuery({
      commanders: ["Kenrith"],
      main: ["Sol Ring", "Thassa's Oracle"],
    });
    const b = normalizeDeckComboQuery({
      commanders: [" kenrith "],
      main: ["THASSA'S  ORACLE", "sol ring", "Sol Ring"],
    });

    expect(deckComboQueryKey(b)).toBe(deckComboQueryKey(a));
    expect(b.main).toEqual(["sol ring", "thassa's oracle"]);
  });

  it("never repeats a commander in the main deck", () => {
    const query = normalizeDeckComboQuery({
      commanders: ["Kenrith"],
      main: ["Kenrith", "Sol Ring"],
    });

    expect(query).toEqual({ commanders: ["kenrith"], main: ["sol ring"] });
  });
});
