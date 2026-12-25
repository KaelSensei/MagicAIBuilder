import { describe, expect, it } from "vitest";
import { edhrecCardUrl, scryfallPrintingUrl } from "./card-links";

describe("scryfallPrintingUrl", () => {
  it("leads to the printing the deck holds", () => {
    expect(scryfallPrintingUrl("FC817E07-c1f3-469f-9cf7-0945dea7400f")).toBe(
      "https://scryfall.com/card/fc817e07-c1f3-469f-9cf7-0945dea7400f"
    );
  });

  it.each([undefined, "", "sol-ring", "../search"])(
    "is null for a row whose printing is %j",
    (id) => {
      expect(scryfallPrintingUrl(id)).toBeNull();
    }
  );
});

describe("edhrecCardUrl", () => {
  it("escapes the name, both halves included", () => {
    expect(edhrecCardUrl("Fire // Ice")).toBe(
      "https://edhrec.com/route/?cc=Fire%20%2F%2F%20Ice"
    );
    expect(edhrecCardUrl("R&D's Secret Lair")).toBe(
      "https://edhrec.com/route/?cc=R%26D's%20Secret%20Lair"
    );
  });
});
