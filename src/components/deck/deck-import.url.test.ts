/**
 * The plan of a URL import: which cards take the command zone, and which join as decklist lines
 * with the copies and the zone the source site gives them.
 *
 * Solitary: `planUrlImport` is pure. The dialog's own tests cover what the deck then takes.
 */
import { describe, expect, it } from "vitest";
import type { UrlImportCard } from "@/lib/import/url-import";
import { indexPrintings } from "@/lib/deck/import-printings";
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

  // I-62 requirement 6.3: `source`, so that an owned printing never replaces the source's.
  it("takes the printing the site names, in the deck and in the command zone, and the name's card for the rest", () => {
    const byName = found("Sol Ring", "Atraxa, Praetors' Voice", "Negate");
    const inPrinting = [
      aScryfallCard({ id: "ring-by-id", name: "Sol Ring" }),
      aScryfallCard({
        id: "atraxa-2x2",
        name: "Atraxa, Praetors' Voice",
        set: "2x2",
        collector_number: "190",
      }),
    ];

    const plan = planUrlImport(
      [
        listed("Atraxa, Praetors' Voice", {
          isCommander: true,
          printing: { setCode: "2x2", collectorNumber: "190" },
        }),
        listed("Sol Ring", { printing: { scryfallId: "ring-by-id" } }),
        listed("Negate", { printing: { scryfallId: "unknown" } }),
      ],
      byName,
      indexPrintings(inPrinting)
    );

    expect(
      plan.commandZone.map(({ card, printing }) => [card.id, printing])
    ).toEqual([["atraxa-2x2", "source"]]);
    expect(plan.lines).toEqual([
      {
        card: inPrinting[0],
        printing: "source",
        quantity: 1,
        zone: "main",
      },
      { card: byName[2], quantity: 1, zone: "main" },
    ]);
  });

  // Scryfall may answer a name with a reversible printing too, which it names twice.
  it("takes a card found by its name in a reversible printing under the card's own name", () => {
    const side = { name: "Sol Ring", type_line: "Artifact", cmc: 1 };
    const plan = planUrlImport(
      [listed("Sol Ring")],
      [
        aScryfallCard({
          name: "Sol Ring // Sol Ring",
          layout: "reversible_card",
          card_faces: [side, side],
        }),
      ]
    );

    expect(plan.lines).toMatchObject([
      { card: { name: "Sol Ring", type_line: "Artifact", cmc: 1 } },
    ]);
  });

  it("leaves out a card Scryfall did not find", () => {
    const plan = planUrlImport(
      [listed("Not A Card"), listed("Negate")],
      found("Negate")
    );

    expect(plan.lines.map(({ card }) => card.name)).toEqual(["Negate"]);
  });
});
