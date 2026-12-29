/**
 * Which decks use a printing, their builds included (I-55 8.1, 8.2). Sociable: on real changes.
 */
import { describe, expect, it } from "vitest";
import { buildCardOf, changesBetween } from "@/lib/deck/builds/build-rows";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { usageInBuilds } from "./printing-usage";

const REMORA = newDeckCard("Mystic Remora", { scryfallId: "remora" });
const STUDY = newDeckCard("Rhystic Study", { scryfallId: "study" });
const MAIN = [STUDY];

const deckWith = (
  ...builds: readonly (readonly [string, readonly NewDeckCard[], boolean?])[]
) => ({
  id: "deck",
  name: "Tides",
  cards: MAIN,
  builds: builds.map(([name, wanted, assembledSeparately = false]) => ({
    deckId: "deck",
    id: name,
    name,
    assembledSeparately,
    changes: changesBetween(MAIN.map(buildCardOf), wanted.map(buildCardOf)),
  })),
});

describe("usageInBuilds", () => {
  it("counts a printing the main build and a build share once, without a reason", () => {
    expect(usageInBuilds(deckWith(["B2", MAIN]), "study")).toEqual([
      { deckId: "deck", deckName: "Tides", zone: "main", quantity: 1 },
    ]);
  });

  it("finds a printing only a build plays, in each zone, and names the build", () => {
    const deck = deckWith([
      "B2",
      [STUDY, REMORA, { ...REMORA, zone: "sideboard", quantity: 2 }],
    ]);

    expect(usageInBuilds(deck, "remora")).toEqual([
      {
        deckId: "deck",
        deckName: "Tides",
        zone: "main",
        quantity: 1,
        builds: [
          { id: "B2", name: "B2", quantity: 1, assembledSeparately: false },
        ],
      },
      {
        deckId: "deck",
        deckName: "Tides",
        zone: "sideboard",
        quantity: 2,
        builds: [
          { id: "B2", name: "B2", quantity: 2, assembledSeparately: false },
        ],
      },
    ]);
  });

  it("adds a build assembled separately", () => {
    const [usage] = usageInBuilds(deckWith(["Paper", MAIN, true]), "study");
    expect(usage.quantity).toBe(2);
  });

  it("answers nothing for a printing no list of the deck has", () => {
    expect(usageInBuilds(deckWith(["B2", MAIN]), "remora")).toEqual([]);
  });
});
