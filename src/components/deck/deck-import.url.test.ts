/**
 * The plan of a URL import: which cards take the command zone, and which join as decklist lines
 * with the copies and the zone the source site gives them.
 *
 * Solitary: `planUrlImport` is pure. The dialog's own tests cover what the deck then takes.
 */
import { describe, expect, it } from "vitest";
import type { UrlImportCard } from "@/lib/import/url-import";
import { aScryfallCard } from "@/test/builders/scryfall";
import { planUrlImport } from "./deck-import";

/** One card of the fetched deck: a main-deck copy unless `facts` says otherwise. */
function listed(
  name: string,
  facts: Partial<UrlImportCard> = {}
): UrlImportCard {
  return {
    name,
    quantity: 1,
    isCommander: false,
    isPartner: false,
    zone: "main",
    ...facts,
  };
}

const found = (...names: string[]) =>
  names.map((name) => aScryfallCard({ id: name, name }));

describe("planUrlImport", () => {
  it("seats the commander, the partner and the companion in that order, whatever the list's", () => {
    const plan = planUrlImport(
      [
        listed("Lurrus of the Dream-Den", { isCompanion: true }),
        listed("Tymna the Weaver", { isPartner: true, isCommander: true }),
        listed("Thrasios, Triton Hero", { isCommander: true }),
      ],
      found(
        "Lurrus of the Dream-Den",
        "Tymna the Weaver",
        "Thrasios, Triton Hero"
      )
    );

    expect(plan.commandZone.map(({ slot, card }) => [slot, card.name])).toEqual(
      [
        ["commander", "Thrasios, Triton Hero"],
        ["partner", "Tymna the Weaver"],
        ["companion", "Lurrus of the Dream-Den"],
      ]
    );
    expect(plan.lines).toEqual([]);
  });

  it("keeps each other card's copies and zone, and matches names whatever their case", () => {
    const plan = planUrlImport(
      [
        listed("forest", { quantity: 10 }),
        listed("Negate", { quantity: 2, zone: "sideboard" }),
      ],
      found("Forest", "Negate")
    );

    expect(
      plan.lines.map(({ card, quantity, zone }) => [card.name, quantity, zone])
    ).toEqual([
      ["Forest", 10, "main"],
      ["Negate", 2, "sideboard"],
    ]);
    expect(plan.commandZone).toEqual([]);
  });

  it("leaves out a card Scryfall did not find", () => {
    const plan = planUrlImport(
      [listed("Not A Card"), listed("Negate")],
      found("Negate")
    );

    expect(plan.lines.map(({ card }) => card.name)).toEqual(["Negate"]);
  });
});
