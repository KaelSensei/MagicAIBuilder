import { describe, expect, it } from "vitest";
import { readDecklistLine } from "@/lib/deck/import";
import { formatCollectionText } from "./collection-text";

describe("formatCollectionText", () => {
  it("formats as quantity + name per line", () => {
    const cards = [
      { name: "Sol Ring", quantity: 1, foil: false },
      { name: "Mana Crypt", quantity: 2, foil: false },
    ];
    const text = formatCollectionText(cards);
    expect(text).toBe("1 Sol Ring\n2 Mana Crypt");
  });

  it("marks a foil card the way deck sites do", () => {
    const cards = [{ name: "Sol Ring", quantity: 1, foil: true }];
    const text = formatCollectionText(cards);
    expect(text).toBe("1 Sol Ring *F*");
  });

  it("writes lines the decklist reader reads back, finish included", () => {
    const line = formatCollectionText([
      { name: "Fire // Ice", quantity: 3, foil: true },
    ]);

    expect(readDecklistLine(line, "main")).toMatchObject({
      kind: "card",
      name: "Fire // Ice",
      asked: 3,
      finish: "foil",
    });
  });

  it("returns empty string for empty collection", () => {
    expect(formatCollectionText([])).toBe("");
  });
});
