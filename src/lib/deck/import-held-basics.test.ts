/** The basic lands an import would add a second time (CR 100.2a, CR 903.5b exempt them from copy limits). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { basicsAddedAgain } from "./import-held-basics";
import type { DeckZone } from "./types";

const FOREST_TYPE = "Basic Land — Forest";

function aLine(
  name: string,
  quantity: number,
  typeLine = FOREST_TYPE,
  zone: DeckZone = "main"
) {
  return { card: aScryfallCard({ name, type_line: typeLine }), quantity, zone };
}

function aRow(
  id: string,
  name: string,
  quantity: number,
  zone: DeckZone = "main"
) {
  return aDeckCard({ id, name, quantity, zone, typeLine: FOREST_TYPE });
}

describe("basicsAddedAgain", () => {
  it("gives the copies held, added and reached for a basic the deck holds", () => {
    expect(
      basicsAddedAgain([aRow("a", "Forest", 5)], [aLine("Forest", 10)])
    ).toEqual([
      { name: "Forest", zone: "main", held: 5, added: 10, total: 15 },
    ]);
  });

  it("adds up the printings of one basic, in the deck and in the list", () => {
    expect(
      basicsAddedAgain(
        [aRow("a", "Forest", 5), aRow("b", "Forest", 2)],
        [aLine("Forest", 3), aLine("Forest", 4)]
      )
    ).toEqual([{ name: "Forest", zone: "main", held: 7, added: 7, total: 14 }]);
  });

  it("leaves out a basic the deck does not hold", () => {
    expect(
      basicsAddedAgain([aRow("a", "Forest", 5)], [aLine("Wastes", 3)])
    ).toEqual([]);
  });

  it("leaves out a card that is not a basic land, whose copy limit speaks for it", () => {
    expect(
      basicsAddedAgain(
        [aRow("a", "Dryad Arbor", 1)],
        [aLine("Dryad Arbor", 1, "Land Creature — Forest Dryad")]
      )
    ).toEqual([]);
  });

  it("leaves out a basic the deck holds in another zone only", () => {
    expect(
      basicsAddedAgain(
        [aRow("a", "Forest", 5, "sideboard")],
        [aLine("Forest", 10)]
      )
    ).toEqual([]);
  });
});
