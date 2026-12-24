/**
 * What the completion page shows after the player swaps or skips a card (I-76 slice 8, requirements
 * 7.1, 7.3 and 7.4). Every answer comes from the real engine, so each figure is one the server would
 * give for the same cards.
 */
import { describe, expect, it } from "vitest";
import { ownedPool } from "@/lib/collection/owned-pool";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import type { CompletionAnswer } from "./completion-answer";
import { completionAnswerOf } from "./completion-answer-of";
import { completionOutcomeOf } from "./completion-outcome";
import {
  reviewCompletion,
  type CompletionReview,
  type SlotChoice,
} from "./completion-review";
import {
  proposeCompletion,
  type CompletionCandidate,
} from "./propose-completion";
import { makeDeckCard } from "./store-card-faces";
import type { Deck } from "./types";

const RAMP = "{T}: Add {C}.";
const DRAW = "Draw three cards.";
const WIPE = "Destroy all creatures.";
const PROTECTION = "Permanents you control gain hexproof until end of turn.";

/** An owned, legal instant that does what its text says. */
const owned = (
  name: string,
  oracle_text: string,
  overrides: Partial<ScryfallCard> = {}
): CompletionCandidate => ({
  card: aScryfallCard({
    id: name,
    name,
    oracle_text,
    type_line: "Instant",
    cmc: 3,
    legalities: { commander: "legal" },
    ...overrides,
  }),
  availability: "ownedMayBeInAnotherDeck",
});

/** A white and blue deck with `open` free slots, `lands` of its 36 lands and no job done. */
function deckWith(open: number, lands = 36, bracket: BracketLevel = 2): Deck {
  return aDeck({
    targetBracket: bracket,
    commander: aDeckCard({
      id: "commander",
      name: "Commander",
      manaCost: "{2}{W}",
      colorIdentity: ["W", "U"],
    }),
    cards: [
      aDeckCard({
        id: "plains",
        name: "Plains",
        typeLine: "Basic Land — Plains",
        oracleText: "",
        category: "land",
        quantity: lands,
      }),
      aDeckCard({
        id: "filler",
        name: "Filler",
        manaCost: "{2}{W}",
        typeLine: "Creature",
        oracleText: "",
        cmc: 3,
        quantity: 99 - open - lands,
      }),
    ],
  });
}

const answerOf = (
  deck: Deck,
  pool: readonly CompletionCandidate[]
): CompletionAnswer =>
  completionAnswerOf({
    deck,
    version: 1,
    proposal: proposeCompletion({ deck, bracket: deck.targetBracket, pool }),
    combos: { state: "checked", heldBack: [] },
    owned: ownedPool({
      collection: pool.map(({ card }) => ({ name: card.name, quantity: 1 })),
      deck: deck.cards,
    }),
    ownedCardsRead: pool.length,
  });

const swappedTo = (cardId: string): SlotChoice => ({
  cardId,
  isSkipped: false,
});
const skipped = (cardId: string): SlotChoice => ({ cardId, isSkipped: true });
const review = (
  answer: CompletionAnswer,
  choices: Readonly<Record<string, SlotChoice>> = {}
) => reviewCompletion(answer, new Map(Object.entries(choices)));

/** Each slot as `card: alternatives`, a skipped one in brackets. */
const shownIn = ({ slots }: CompletionReview) =>
  slots.map(({ card, isSkipped, alternatives }) => {
    const name = isSkipped ? `[${card.name}]` : card.name;
    return `${name}: ${alternatives.map((other) => other.name).join(", ")}`;
  });
const countsOf = ({ meter }: CompletionReview) =>
  Object.fromEntries(meter.map(({ role, after }) => [role, after]));
const reasonsOf = (
  { slots }: CompletionReview,
  slot: number,
  alternative?: number
) => {
  const card =
    alternative === undefined
      ? slots[slot]?.card
      : slots[slot]?.alternatives[alternative];
  return card?.fills.map(({ role, from }) => `${role} from ${from}`);
};

/** Does two jobs, asks for blue and costs a lot, so taking it out moves every figure. */
const both = owned("Both", `${RAMP}\n${DRAW}`, {
  mana_cost: "{4}{U}{U}",
  color_identity: ["U"],
  cmc: 6,
});
/** Two slots: Both for ramp, then Draw A. */
const twoSlots = () =>
  answerOf(deckWith(2 + 6, 30), [
    both,
    owned("Ramp A", RAMP),
    owned("Ramp B", RAMP),
    owned("Draw A", DRAW),
    owned("Draw B", DRAW),
  ]);

describe("a proposal the player has not changed", () => {
  it("is the server's, each slot with its alternatives and why", () => {
    const answer = twoSlots();

    const untouched = review(answer);

    expect(shownIn(untouched)).toEqual([
      "Both: Ramp A, Ramp B",
      "Draw A: Draw B",
    ]);
    expect(reasonsOf(untouched, 1)).toEqual(["cardDraw from 1"]);
    expect(reasonsOf(untouched, 1, 0)).toEqual(["cardDraw from 1"]);
    expect(untouched).toMatchObject({
      basicLands: answer.basicLands,
      heldBasics: answer.heldBasics,
      landFormula: answer.landFormula,
      figures: answer.figures,
      meter: answer.meter,
      shortfalls: answer.shortfalls,
      slotsLeft: answer.slotsLeft,
    });
  });

  it("stays the server's when a choice changes nothing", () => {
    const answer = twoSlots();

    expect(review(answer, { Both: swappedTo("Both") })).toEqual(review(answer));
  });
});

describe("the owned share (7.4)", () => {
  // The deck holds its commander and 61 spells the player does not own, and 30 basic lands.
  const before = { owned: 30, total: 92 };

  it("counts the proposed cards, not the basic lands still to add", () => {
    expect(review(twoSlots()).ownedShare).toEqual({
      before,
      after: { owned: 32, total: 94 },
    });
  });

  it("leaves a skipped card out, and counts a swapped one", () => {
    const choices = { Both: skipped("Both"), "Draw A": swappedTo("Draw B") };

    expect(review(twoSlots(), choices).ownedShare).toEqual({
      before,
      after: { owned: 31, total: 93 },
    });
  });
});

describe("a swap (7.1)", () => {
  it("puts the card in the slot, and gives its pick back as the first alternative", () => {
    const answer = twoSlots();

    const swapped = review(answer, { Both: swappedTo("Ramp B") });

    expect(shownIn(swapped)).toEqual([
      "Ramp B: Both, Ramp A",
      "Draw A: Draw B",
    ]);
    expect(swapped.slots.map(({ id }) => id)).toEqual(["Both", "Draw A"]);
    expect(swapped.slotsLeft).toBe(answer.slotsLeft);
  });

  it("counts again for the later slots (7.3)", () => {
    const swapped = review(twoSlots(), { Both: swappedTo("Ramp A") });

    expect(reasonsOf(swapped, 0)).toEqual(["ramp from 0"]);
    expect(reasonsOf(swapped, 1)).toEqual(["cardDraw from 0"]);
    expect(reasonsOf(swapped, 1, 0)).toEqual(["cardDraw from 0"]);
    expect(countsOf(swapped)).toMatchObject({ ramp: 1, cardDraw: 1 });
  });

  it("names only the missing job of a card that also does one the deck has enough of", () => {
    const deck = deckWith(1);
    const rampDone = {
      ...deck,
      cards: deck.cards.map((card) =>
        card.name === "Filler" ? { ...card, oracleText: RAMP } : card
      ),
    };
    const answer = answerOf(rampDone, [both, owned("Draw A", DRAW)]);

    const swapped = review(answer, { Both: swappedTo("Draw A") });

    expect(shownIn(swapped)).toEqual(["Draw A: Both"]);
    expect(reasonsOf(swapped, 0, 0)).toEqual(["cardDraw from 0"]);
  });

  it("gives the figures and the basic lands the engine gives for the same cards (7.4)", () => {
    const deck = deckWith(2 + 6, 30);
    const answer = twoSlots();

    const swapped = review(answer, { Both: swappedTo("Ramp A") });

    const projected = {
      ...deck,
      cards: [
        ...deck.cards,
        makeDeckCard(owned("Ramp A", RAMP).card),
        makeDeckCard(owned("Draw A", DRAW).card),
      ],
    };
    const outcome = completionOutcomeOf({
      deck,
      projected,
      bracket: 2,
      landSlots: 6,
    });
    expect(swapped).toMatchObject(outcome);
    // Nothing asks for blue once Both is out: its Islands become Plains, whose row the deck holds.
    expect(answer.heldBasics).toEqual([]);
    expect(swapped.heldBasics).toEqual([
      { cardId: "plains", name: "Plains", quantity: 30 },
    ]);
  });

  it("moves a job that is no longer short past its minimum, and still says so", () => {
    const considering = (name: string, text: string) =>
      ({ ...owned(name, text), availability: "considering" }) as const;
    const answer = answerOf(deckWith(2), [
      considering("Ramp A", RAMP),
      considering("Shield A", PROTECTION),
      owned("Ramp and shield", `${RAMP}\n${PROTECTION}`),
    ]);
    expect(shownIn(review(answer))).toEqual([
      "Ramp A: Ramp and shield",
      "Shield A: Ramp and shield",
    ]);

    const swapped = review(answer, { "Ramp A": swappedTo("Ramp and shield") });

    // Bracket 2 asks for one protection card, which the first slot now brings.
    expect(reasonsOf(swapped, 1)).toEqual(["protection from 1"]);
    expect(countsOf(swapped)).toMatchObject({ protection: 2 });
  });
});

/** Two slots for the same job, which offer the same two other cards. */
const twoRamps = () =>
  answerOf(
    deckWith(2),
    ["Ramp A", "Ramp B", "Ramp C", "Ramp D"].map((name) => owned(name, RAMP))
  );

describe("a card two slots offer", () => {
  it("leaves the other slot once one has taken it", () => {
    expect(shownIn(review(twoRamps()))).toEqual([
      "Ramp A: Ramp C, Ramp D",
      "Ramp B: Ramp C, Ramp D",
    ]);

    expect(
      shownIn(review(twoRamps(), { "Ramp A": swappedTo("Ramp C") }))
    ).toEqual(["Ramp C: Ramp A, Ramp D", "Ramp B: Ramp D"]);
  });

  it("cannot be put back where it was skipped once another slot has it", () => {
    const free = review(twoRamps(), { "Ramp A": skipped("Ramp C") });
    expect(shownIn(free)[1]).toBe("Ramp B: Ramp C, Ramp D");
    expect(free.slots[0]?.canPutBack).toBe(true);

    const taken = review(twoRamps(), {
      "Ramp A": skipped("Ramp C"),
      "Ramp B": swappedTo("Ramp C"),
    });

    expect(taken.slots[0]?.canPutBack).toBe(false);
    expect(shownIn(taken)).toEqual([
      "[Ramp C]: Ramp A, Ramp D",
      "Ramp C: Ramp B, Ramp D",
    ]);
  });
});

describe("a skip (7.1)", () => {
  it("leaves the slot open and takes the card out of every count", () => {
    const answer = twoSlots();

    const left = review(answer, { Both: skipped("Both") });

    expect(shownIn(left)).toEqual(["[Both]: Ramp A, Ramp B", "Draw A: Draw B"]);
    expect(left.slotsLeft).toBe(answer.slotsLeft + 1);
    expect(countsOf(left)).toMatchObject({ ramp: 0, cardDraw: 1 });
    expect(left.figures.after.averageManaValue).toBe(3);
    // What the card would do if it came back.
    expect(reasonsOf(left, 0)).toEqual(["ramp from 0", "cardDraw from 0"]);
  });

  it("of every card gives the deck as it is", () => {
    const answer = twoSlots();

    const left = review(answer, {
      Both: skipped("Both"),
      "Draw A": skipped("Draw A"),
    });

    expect(left.figures.after).toEqual(left.figures.before);
    expect(left.meter.every(({ before, after }) => before === after)).toBe(
      true
    );
  });
});

describe("the jobs left short", () => {
  it("say it comes from the player's choice when it does", () => {
    const answer = twoSlots();
    expect(answer.shortfalls).toEqual([
      { role: "ramp", missing: 8, because: "noSlot" },
      { role: "cardDraw", missing: 8, because: "noSlot" },
      { role: "targetedInteraction", missing: 8, because: "noCandidate" },
      { role: "massInteraction", missing: 2, because: "noCandidate" },
      { role: "protection", missing: 1, because: "noCandidate" },
    ]);

    // One card for one: the deck still has no slot, and one card less draws.
    expect(
      review(answer, { Both: swappedTo("Ramp A") }).shortfalls.slice(0, 3)
    ).toEqual([
      { role: "ramp", missing: 8, because: "noSlot" },
      { role: "cardDraw", missing: 9, because: "yourChoice" },
      { role: "targetedInteraction", missing: 8, because: "noCandidate" },
    ]);
    // A skip opens a slot, so "no slot left" is no longer why.
    expect(
      review(answer, { "Draw A": skipped("Draw A") }).shortfalls.slice(0, 3)
    ).toEqual([
      { role: "ramp", missing: 8, because: "yourChoice" },
      { role: "cardDraw", missing: 9, because: "yourChoice" },
      { role: "targetedInteraction", missing: 8, because: "noCandidate" },
    ]);
  });

  it("leave out a job a swap completes", () => {
    const answer = answerOf(deckWith(1), [
      { ...owned("Wipe A", WIPE), availability: "considering" },
      owned("Wipe and shield", `${WIPE}\n${PROTECTION}`),
    ]);
    const rolesShort = (choices: Parameters<typeof review>[1] = {}) =>
      review(answer, choices).shortfalls.map(({ role }) => role);

    expect(rolesShort()).toContain("protection");
    expect(
      rolesShort({ "Wipe A": swappedTo("Wipe and shield") })
    ).not.toContain("protection");
  });

  it("name a job the swap opens", () => {
    const answer = answerOf(deckWith(1), [
      owned("Shield and draw", `${DRAW}\n${PROTECTION}`),
      owned("Draw A", DRAW),
    ]);
    const shielded = ({ shortfalls }: Pick<CompletionReview, "shortfalls">) =>
      shortfalls.filter(({ role }) => role === "protection");

    expect(shielded(answer)).toEqual([]);
    expect(
      shielded(review(answer, { "Shield and draw": swappedTo("Draw A") }))
    ).toEqual([{ role: "protection", missing: 1, because: "yourChoice" }]);
  });
});

describe("the Game Changer limit across the player's choices", () => {
  const changer = (name: string, text: string) =>
    owned(name, text, { game_changer: true });
  const first = (name: string, text: string) =>
    ({ ...owned(name, text), availability: "considering" }) as const;
  /** Bracket 3 allows three; the deck holds two, so either slot may bring one, never both. */
  const oneChangerLeft = () => {
    const deck = deckWith(4, 35, 3);
    const held = ["Changer 1", "Changer 2"].map((name) =>
      aDeckCard({ id: name, name, oracleText: "", isGameChanger: true })
    );
    return answerOf({ ...deck, cards: [...deck.cards, ...held] }, [
      first("Ramp A", RAMP),
      changer("Ramp GC", RAMP),
      first("Draw A", DRAW),
      changer("Draw GC", DRAW),
    ]);
  };

  it("takes the other Game Changers off the list once it is reached", () => {
    expect(shownIn(review(oneChangerLeft()))).toEqual([
      "Ramp A: Ramp GC",
      "Draw A: Draw GC",
    ]);

    const swapped = review(oneChangerLeft(), {
      "Ramp A": swappedTo("Ramp GC"),
    });

    expect(shownIn(swapped)).toEqual(["Ramp GC: Ramp A", "Draw A: "]);
    expect(swapped.figures.after.gameChangers).toBe(3);
  });

  it("keeps a skipped Game Changer out while another slot holds the last place", () => {
    const skippedOnly = review(oneChangerLeft(), {
      "Ramp A": skipped("Ramp GC"),
    });
    expect(skippedOnly.slots[0]?.canPutBack).toBe(true);
    expect(shownIn(skippedOnly)[1]).toBe("Draw A: Draw GC");

    const taken = review(oneChangerLeft(), {
      "Ramp A": skipped("Ramp GC"),
      "Draw A": swappedTo("Draw GC"),
    });

    expect(taken.slots[0]?.canPutBack).toBe(false);
    expect(shownIn(taken)).toEqual(["[Ramp GC]: Ramp A", "Draw GC: Draw A"]);
  });
});
