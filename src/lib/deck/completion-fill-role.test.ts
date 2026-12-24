/** "Fill this role" on the completion page (I-76 requirement 7.2). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import type {
  CompletionAnswer,
  CompletionAnswerCard,
} from "./completion-answer";
import { withRoleFilled } from "./completion-fill-role";
import { reviewCompletion, type SlotChoice } from "./completion-review";
import type { SlotRole } from "./slot-roles";

const aCard = (
  name: string,
  role: SlotRole,
  isGameChanger = false
): CompletionAnswerCard => ({
  scryfallId: name,
  name,
  typeLine: "Artifact",
  manaValue: 3,
  availability: "ownedMayBeInAnotherDeck",
  jobs: [{ role, line: "" }],
  row: aDeckCard({ id: name, name, isGameChanger }),
});

const aLine = (
  card: CompletionAnswerCard,
  job: SlotRole,
  alternatives: readonly string[]
) => ({ ...card, job, fills: [], alternatives });

/** Two slots for ramp and one for draw, at Bracket 3; the deck holds two Game Changers of three. */
const answer: CompletionAnswer = {
  deck: aDeck({
    cards: ["Changer 1", "Changer 2"].map((name) =>
      aDeckCard({ id: name, name, isGameChanger: true })
    ),
  }),
  deckName: "Deck",
  deckVersion: 1,
  heldBasics: [],
  ruleVersion: 5,
  bracket: 3,
  openSlots: 3,
  landSlots: 0,
  basicLands: { split: "colourless", basics: [] },
  slotsLeft: 0,
  ownedCopies: [],
  ownedCards: 6,
  ownedCardsRead: 6,
  lines: [
    aLine(aCard("Ramp A", "ramp", true), "ramp", ["Ramp C"]),
    aLine(aCard("Ramp B", "ramp"), "ramp", ["Ramp C"]),
    aLine(aCard("Draw A", "cardDraw"), "cardDraw", ["Draw GC"]),
  ],
  alternativeCards: [
    aCard("Ramp C", "ramp"),
    aCard("Draw GC", "cardDraw", true),
  ],
  combos: { state: "checked", heldBack: [] },
  drops: { shown: [], total: 0 },
  landFormula: null,
  figures: {
    before: { averageManaValue: 0, gameChangers: 2 },
    after: { averageManaValue: 0, gameChangers: 3 },
    gameChangerLimit: 3,
  },
  meter: [],
  shortfalls: [],
};

const skipped = (cardId: string): SlotChoice => ({ cardId, isSkipped: true });
const swappedTo = (cardId: string): SlotChoice => ({
  cardId,
  isSkipped: false,
});

/** What each slot holds once ramp is filled, a skipped card in brackets. */
const filled = (choices: Readonly<Record<string, SlotChoice>>) =>
  reviewCompletion(
    answer,
    withRoleFilled(answer, new Map(Object.entries(choices)), "ramp")
  ).slots.map(({ card, isSkipped }) =>
    isSkipped ? `[${card.name}]` : card.name
  );

describe("filling a role", () => {
  it("brings back the top pick of each slot skipped for that job, and of no other", () => {
    expect(
      filled({
        "Ramp A": skipped("Ramp A"),
        "Ramp B": skipped("Ramp C"),
        "Draw A": skipped("Draw A"),
      })
    ).toEqual(["Ramp A", "Ramp B", "[Draw A]"]);
  });

  it("keeps the card the player swapped in", () => {
    expect(
      filled({ "Ramp A": skipped("Ramp A"), "Ramp B": swappedTo("Ramp C") })
    ).toEqual(["Ramp A", "Ramp C", "Draw A"]);
  });

  it("takes the next card that fits when the other slots leave no room for the top pick", () => {
    expect(
      filled({ "Ramp A": skipped("Ramp A"), "Draw A": swappedTo("Draw GC") })
    ).toEqual(["Ramp C", "Ramp B", "Draw GC"]);
  });

  it("never gives one card to two slots, and leaves open the slot no card fits", () => {
    expect(
      filled({
        "Ramp A": skipped("Ramp A"),
        "Ramp B": swappedTo("Ramp C"),
        "Draw A": swappedTo("Draw GC"),
      })
    ).toEqual(["[Ramp A]", "Ramp C", "Draw GC"]);
  });

  it("puts back the held card when the top pick cannot come back", () => {
    expect(
      filled({ "Ramp A": skipped("Ramp C"), "Draw A": swappedTo("Draw GC") })
    ).toEqual(["Ramp C", "Ramp B", "Draw GC"]);
  });
});
