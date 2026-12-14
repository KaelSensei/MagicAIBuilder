import { describe, expect, it } from "vitest";
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
} from "@/modules/format-rules";
import {
  cardNamesToReview,
  decksToNotify,
  decksToReview,
} from "./decks-to-review";

const HISTORY = {
  rules: currentCommanderRules(),
  announcements: COMMANDER_ANNOUNCEMENTS,
};

function held(deckId: string, name: string, isCompanion = false) {
  return { deckId, deckName: `Deck ${deckId}`, name, isCompanion };
}

describe("the decks a player should look at again (I-48 slice 4)", () => {
  it("keeps a deck the newest announcement touched, and says what it did", () => {
    expect(decksToReview([held("a", "Mana Drain")], HISTORY)).toEqual([
      {
        deckId: "a",
        deckName: "Deck a",
        standing: expect.objectContaining({
          banned: [],
          changes: [
            {
              date: "2026-12-14",
              changes: [
                { list: "gameChangers", added: ["Mana Drain"], removed: [] },
              ],
            },
          ],
        }),
      },
    ]);
  });

  it("keeps a deck that holds a banned card, whenever it was banned", () => {
    const [deck] = decksToReview([held("a", "Mana Crypt")], HISTORY);

    expect(deck?.standing).toMatchObject({
      banned: ["Mana Crypt"],
      changes: [],
    });
  });

  it("keeps a deck whose companion is banned in that role, not one that plays it", () => {
    const lutri = "Lutri, the Spellchaser";
    const decks = decksToReview(
      [held("companion", lutri, true), held("main", lutri)],
      { ...HISTORY, announcements: COMMANDER_ANNOUNCEMENTS.slice(0, 1) }
    );

    expect(decks.map(({ deckId }) => deckId)).toEqual(["companion"]);
  });

  it("leaves out a deck only an older announcement touched", () => {
    expect(decksToReview([held("a", "Food Chain")], HISTORY)).toEqual([]);
  });

  it("gathers the cards of one deck, and keeps the decks in the order given", () => {
    const decks = decksToReview(
      [
        held("b", "Mana Crypt"),
        held("a", "Mana Drain"),
        held("b", "Black Lotus"),
      ],
      HISTORY
    );

    expect(decks.map(({ deckId }) => deckId)).toEqual(["b", "a"]);
    expect(decks[0]?.standing.banned).toEqual(["Black Lotus", "Mana Crypt"]);
  });

  it("names every card worth looking for in the decks, once", () => {
    const names = cardNamesToReview(HISTORY);

    expect(names).toEqual(
      expect.arrayContaining([
        "Mana Crypt",
        "Mana Drain",
        "Lutri, the Spellchaser",
      ])
    );
    expect(names).not.toContain("Food Chain");
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("the decks whose player is told about the newest announcement (I-48 slice 5)", () => {
  const createdOn = (day: string, deckId: string, name: string) => ({
    ...held(deckId, name),
    deckCreatedAt: new Date(`${day}T23:30:00Z`),
  });
  const told = (cards: Parameters<typeof decksToNotify>[0]) =>
    decksToNotify(cards, HISTORY).map(({ deckId }) => deckId);

  it("tells about a deck that existed on the announcement's day, not one made later", () => {
    expect(
      told([
        createdOn("2025-06-01", "older", "Mana Drain"),
        createdOn("2026-12-14", "same-day", "Mana Drain"),
        createdOn("2026-12-15", "later", "Mana Drain"),
      ])
    ).toEqual(["older", "same-day"]);
  });

  it("leaves out a deck with a card banned long ago, which the announcement did not touch", () => {
    expect(told([createdOn("2025-06-01", "a", "Mana Crypt")])).toEqual([]);
  });
});
