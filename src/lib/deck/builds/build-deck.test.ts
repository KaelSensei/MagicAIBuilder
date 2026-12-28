/** The deck a playtest of a build deals (I-55 7.6). */
import { describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { playedDeckOfBuild } from "./build-deck";
import { buildCardOf, changesBetween } from "./build-rows";
import { openBuildOf } from "./open-build";

const FOREST = newDeckCard("Forest", { quantity: 6 });
const SWAMP = newDeckCard("Swamp", { scryfallId: "swamp-of-the-build" });
const MAIN = [FOREST].map(buildCardOf);

const deckOf = (
  targetBracket: number | null,
  mainTargetBracket = 4,
  waiting = false
) => {
  const open = openBuildOf({
    build: {
      id: "table",
      slug: "table-b2",
      name: "Table B2",
      description: null,
      position: 0,
      targetBracket,
      manualBracket: null,
      changeCount: 1,
      createdAt: "2026-12-28T10:00:00.000Z",
      updatedAt: "2026-12-28T10:00:00.000Z",
    },
    deckName: "Atraxa",
    format: "commander",
    mainTargetBracket,
    mainFingerprint: "main",
    main: MAIN,
    changes: changesBetween(MAIN, [FOREST, SWAMP].map(buildCardOf)),
    reviewedSnapshotId: null,
  });
  return playedDeckOfBuild("deck-1", {
    ...open,
    waiting: waiting
      ? [
          {
            kind: "setLine",
            zone: "main",
            card: null,
            name: "Forest",
            quantity: 2,
          },
        ]
      : [],
  });
};

describe("playedDeckOfBuild", () => {
  it("is the build's list, under the deck's own id and name", () => {
    const deck = deckOf(null);

    expect(deck).toMatchObject({ id: "deck-1", name: "Atraxa" });
    expect(
      deck.cards.map(({ name, quantity, scryfallId }) => [
        name,
        quantity,
        scryfallId,
      ])
    ).toEqual([
      ["Forest", 6, FOREST.scryfallId],
      ["Swamp", 1, "swamp-of-the-build"],
    ]);
  });

  it.each([
    ["the build's target", 2, 4, 2],
    ["the main build's when the build has none", null, 4, 4],
    ["the usual one when neither can be read", null, 9, 3],
  ])("aims at %s", (_which, own, main, expected) => {
    expect(deckOf(own, main).targetBracket).toBe(expected);
  });

  it("deals what the screen shows, edits on their way included", () => {
    expect(deckOf(null, 4, true).cards[0].quantity).toBe(2);
  });
});
