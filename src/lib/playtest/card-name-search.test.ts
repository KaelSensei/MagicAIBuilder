/** Solitary tests for the name search the playtest's card lists share. */
import { describe, expect, it } from "vitest";
import { matchingCardName } from "./card-name-search";

const FOREST = { name: "Forêt", cardName: "Forest" };
const RING = { name: "Anneau solaire", cardName: "Sol Ring" };
const CARDS = [RING, FOREST];

describe("matchingCardName", () => {
  it.each([
    { by: "the name the player reads", query: "SOLAIRE", found: [RING] },
    { by: "the English name", query: "fores", found: [FOREST] },
    {
      by: "a name typed with spaces around it",
      query: " forêt ",
      found: [FOREST],
    },
    { by: "either name", query: "r", found: [RING, FOREST] },
    { by: "no name", query: "counterspell", found: [] },
  ])("finds a card by $by", ({ query, found }) => {
    expect(matchingCardName(CARDS, query)).toEqual(found);
  });

  it("gives every card for a blank query", () => {
    expect(matchingCardName(CARDS, "  ")).toEqual(CARDS);
  });
});
