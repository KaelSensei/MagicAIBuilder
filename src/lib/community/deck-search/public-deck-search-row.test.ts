/** Which decks deck search keeps a row for, and what the row says (I-75 slice 1). */
import { describe, expect, it } from "vitest";
import { publicDeckSearchRow } from "./public-deck-search-row";
import {
  ATRAXA,
  cardForSearch,
  deckForSearch,
} from "./testing/deck-for-search";

/** The row of a deck the test expects to have one. */
function rowOf(overrides: Parameters<typeof deckForSearch>[0]) {
  const row = publicDeckSearchRow(deckForSearch(overrides));
  if (row === null) throw new Error("The deck has no search row");
  return row;
}

describe("the search row of a deck", () => {
  it("states what a public deck shows", () => {
    expect(publicDeckSearchRow(deckForSearch())).toEqual({
      deckId: "deck-1",
      ownerId: "player-1",
      name: "Counters",
      commanderSlug: "atraxa-praetors-voice",
      pairSlug: null,
      colorIdentity: 0b10111,
      cardCount: 2,
      cardNames: ["atraxa, praetors' voice", "sol ring"],
      priceUsdCents: 2100,
      declaredBracket: 3,
      hasPrimer: false,
      seekingFeedback: false,
      isAiGenerated: false,
      isFork: false,
      hasBanned: false,
      createdAt: new Date("2026-11-01T10:00:00.000Z"),
      updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    });
  });

  it.each([
    ["private", { isPublic: false }],
    ["kept out of search by its author", { listedInSearch: false }],
    ["hidden by a moderator", { moderationState: "hidden" }],
    ["without an owner", { owner: null }],
    [
      "of a player whose profile a moderator hid",
      { owner: { id: "player-1", moderationState: "hidden" } },
    ],
  ])("does not exist for a deck %s", (_what, overrides) => {
    expect(publicDeckSearchRow(deckForSearch(overrides))).toBeNull();
  });

  it("names both commanders of a pair, and joins their colours", () => {
    const tymna = cardForSearch("Tymna the Weaver", {
      isCommander: true,
      colorIdentity: ["W", "B"],
    });
    const kraum = cardForSearch("Kraum, Ludevic's Opus", {
      isPartner: true,
      colorIdentity: ["U", "R"],
    });

    expect(rowOf({ cards: [kraum, tymna] })).toMatchObject({
      commanderSlug: "tymna-the-weaver",
      pairSlug: "kraum-ludevics-opus",
      colorIdentity: 0b01111,
    });
  });

  it("reads the commander from the command zone before the deck's own record", () => {
    expect(rowOf({ commanderName: "Someone Else" }).commanderSlug).toBe(
      "atraxa-praetors-voice"
    );
  });

  it("takes the recorded commander when no card row leads the deck", () => {
    const { commanderSlug } = rowOf({ cards: [cardForSearch("Sol Ring")] });

    expect(commanderSlug).toBe("atraxa-praetors-voice");
  });

  it("claims no commander and no colours for a deck without a command zone", () => {
    const row = rowOf({ commanderName: null, cards: [cardForSearch("Opt")] });

    expect(row).toMatchObject({ commanderSlug: null, colorIdentity: null });
  });

  it("keeps a colourless identity apart from an unknown one", () => {
    const kozilek = cardForSearch("Kozilek", { isCommander: true });

    expect(rowOf({ cards: [kozilek] }).colorIdentity).toBe(0);
  });

  // CR 702.139a: a companion starts outside the deck.
  it("leaves out the sideboard, the cards under consideration and the companion", () => {
    const row = rowOf({
      cards: [
        ATRAXA,
        cardForSearch("Forest", { quantity: 3, price: 0.1 }),
        cardForSearch("Negate", { zone: "sideboard", price: 50 }),
        cardForSearch("Opt", { zone: "maybeboard", isBanned: true }),
        cardForSearch("Lurrus", { category: "companion", isBanned: true }),
      ],
    });

    expect(row).toMatchObject({
      cardCount: 4,
      cardNames: ["atraxa, praetors' voice", "forest"],
      priceUsdCents: 2030,
      hasBanned: false,
    });
  });

  it("names a card once, whatever its printings", () => {
    const row = rowOf({
      cards: [ATRAXA, cardForSearch("Forest"), cardForSearch("Forest")],
    });

    expect(row.cardNames).toEqual(["atraxa, praetors' voice", "forest"]);
  });

  it("names the cards in one order, whatever the order of the rows", () => {
    const row = rowOf({
      cards: [ATRAXA, cardForSearch("Sol Ring"), cardForSearch("Forest")],
    });

    expect(row.cardNames).toEqual([
      "atraxa, praetors' voice",
      "forest",
      "sol ring",
    ]);
  });

  // AC-75-111: a missing price is unknown, never zero.
  it("has no price when one of its cards has none", () => {
    const unpriced = cardForSearch("Sol Ring", { price: null });

    expect(rowOf({ cards: [ATRAXA, unpriced] }).priceUsdCents).toBeNull();
  });

  // The routes accept $100,000 a card; an integer column would refuse the sum, and the save with it.
  it("caps a price the column cannot hold", () => {
    const dear = cardForSearch("Lotus", { price: 100_000, quantity: 99 });
    const cards = ["a", "b", "c"].map((name) => ({ ...dear, name }));

    expect(rowOf({ cards }).priceUsdCents).toBe(2_147_483_647);
  });

  it.each([
    ["words", "How it wins", true],
    ["blanks", "  \n", false],
    ["nothing", null, false],
  ])(
    "has a primer when the description holds %s",
    (_what, description, has) => {
      expect(rowOf({ description }).hasPrimer).toBe(has);
    }
  );

  it("says when the deck is a copy, was built by AI or asks for feedback", () => {
    const row = rowOf({
      forkedFromDeckId: "deck-0",
      isAIGenerated: true,
      seekingFeedback: true,
    });

    expect(row).toMatchObject({
      isFork: true,
      isAiGenerated: true,
      seekingFeedback: true,
    });
  });

  it("says when a card is banned, by today's list as every public page does", () => {
    const stored = cardForSearch("Not On Any List", { isBanned: true });
    const missed = cardForSearch("Balance");

    expect(rowOf({ cards: [ATRAXA, stored] }).hasBanned).toBe(true);
    expect(rowOf({ cards: [ATRAXA, missed] }).hasBanned).toBe(true);
  });
});
