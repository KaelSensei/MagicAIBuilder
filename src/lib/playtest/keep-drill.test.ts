/**
 * Solitary tests of the keep drill (I-07, US-07-119 and US-07-120): a deck, the player's calls
 * and a seeded shuffle in, the hands, the guide's verdicts and the score out.
 *
 * A main deck of exactly seven cards is dealt whole each time, so its hand class is known
 * whatever the shuffle; `aSevenOf` builds one.
 */
import { describe, expect, it } from "vitest";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { seededRandom } from "@/test/seeded-random";
import type { PlaytestDeps } from "./engine";
import {
  answerDrillHand,
  drillResult,
  nextDrillHand,
  nextDrillStage,
  startKeepDrill,
  type DrillCall,
  type KeepDrill,
} from "./keep-drill";

const seededDeps = (seed = 1): Pick<PlaytestDeps, "random"> => ({
  random: seededRandom(seed),
});

const land = (id: string): DeckCard =>
  aDeckCard({
    id,
    name: id,
    typeLine: "Basic Land — Forest",
    category: "land",
  });
const cheapRamp = (id: string): DeckCard =>
  aDeckCard({ id, name: id, typeLine: "Artifact", category: "ramp", cmc: 2 });
const spell = (id: string): DeckCard =>
  aDeckCard({ id, name: id, typeLine: "Creature — Giant", cmc: 5 });

const cards = (
  count: number,
  card: (id: string) => DeckCard,
  name: string
): readonly DeckCard[] =>
  Array.from({ length: count }, (_, index) => card(`${name} ${index + 1}`));

/** A Commander deck whose main deck is these cards. */
const aCommanderDeck = (
  main: readonly DeckCard[],
  targetBracket: Deck["targetBracket"]
): Deck =>
  aDeck({
    format: "commander",
    commander: spell("Commander"),
    cards: [...main],
    targetBracket,
  });

/** A deck whose every hand holds this many lands and cheap ramp pieces, spells for the rest. */
const aSevenOf = (
  hand: { readonly lands: number; readonly ramp: number },
  targetBracket: Deck["targetBracket"]
): Deck =>
  aCommanderDeck(
    [
      ...cards(hand.lands, land, "Forest"),
      ...cards(hand.ramp, cheapRamp, "Signet"),
      ...cards(7 - hand.lands - hand.ramp, spell, "Giant"),
    ],
    targetBracket
  );

/** Starts a drill on a deck known to have an opening hand. */
const aDrillOf = (deck: Deck, deps = seededDeps()): KeepDrill => {
  const drill = startKeepDrill(deck, deps);
  if (drill === null) throw new Error("the main deck has no seven cards");
  return drill;
};

describe("starting a keep drill", () => {
  it("deals a first seven from the main deck and waits for the player's call", () => {
    const deck = aCommanderDeck(cards(40, spell, "Giant"), 3);

    const drill = aDrillOf(deck);

    const mainDeck = new Set(deck.cards.map((card) => card.name));
    expect(drill.hand).toHaveLength(7);
    expect(drill.hand.every((card) => mainDeck.has(card.name))).toBe(true);
    expect(drill).toMatchObject({
      number: 1,
      stage: "firstSeven",
      answer: null,
    });
  });

  it("cannot start on a main deck of fewer than seven cards", () => {
    const deck = aCommanderDeck(cards(6, land, "Forest"), 3);

    expect(startKeepDrill(deck, seededDeps())).toBeNull();
  });
});

describe("calling a drill hand", () => {
  it("reveals the guide's verdict and its margin once the player has called", () => {
    const drill = aDrillOf(aSevenOf({ lands: 3, ramp: 1 }, 3));

    const answered = answerDrillHand(drill, "keep");

    expect(answered.answer).toEqual({
      call: "keep",
      outcome: "matched",
      advice: {
        kind: "bracket",
        verdict: "keep",
        bracket: 3,
        stage: "firstSeven",
        against: "freshSeven",
        marginPct: 7.2,
      },
    });
  });

  // Bracket 3 gives 3 lands and 1 cheap ramp +7.2%, 1 land alone -30.4%; bracket 1 gives 3 lands
  // alone +0.2%, a judgment call. The guide has no figure and states no rule for six lands.
  it.each([
    {
      hand: { lands: 3, ramp: 1 },
      bracket: 3,
      call: "mulligan",
      outcome: "missed",
    },
    {
      hand: { lands: 1, ramp: 0 },
      bracket: 3,
      call: "mulligan",
      outcome: "matched",
    },
    {
      hand: { lands: 1, ramp: 0 },
      bracket: 3,
      call: "keep",
      outcome: "missed",
    },
    {
      hand: { lands: 3, ramp: 0 },
      bracket: 1,
      call: "keep",
      outcome: "judgment",
    },
    {
      hand: { lands: 3, ramp: 0 },
      bracket: 1,
      call: "mulligan",
      outcome: "judgment",
    },
    {
      hand: { lands: 6, ramp: 0 },
      bracket: 3,
      call: "keep",
      outcome: "noRule",
    },
    {
      hand: { lands: 6, ramp: 0 },
      bracket: 3,
      call: "mulligan",
      outcome: "noRule",
    },
    // No bracket 1 figure for this hand; "Zero lands: mulligan" holds in every shell.
    {
      hand: { lands: 0, ramp: 2 },
      bracket: 1,
      call: "mulligan",
      outcome: "matched",
    },
  ] as const)(
    "counts $call on $hand.lands lands and $hand.ramp cheap ramp in bracket $bracket as $outcome",
    ({ hand, bracket, call, outcome }) => {
      const drill = aDrillOf(aSevenOf(hand, bracket));

      expect(answerDrillHand(drill, call).answer?.outcome).toBe(outcome);
    }
  );
});

describe("scoring a drill", () => {
  it("counts a hand once: the call cannot change after the verdict", () => {
    const drill = aDrillOf(aSevenOf({ lands: 3, ramp: 1 }, 3));
    const answered = answerDrillHand(drill, "mulligan");

    expect(answerDrillHand(answered, "keep")).toBe(answered);
  });

  /** Plays these calls on hands of one class, one after another. */
  const drillOf = (deck: Deck, calls: readonly DrillCall[]): KeepDrill => {
    const deps = seededDeps();
    return calls.reduce<KeepDrill>(
      (drill, call) => answerDrillHand(nextDrillHand(drill, deps), call),
      aDrillOf(deck, deps)
    );
  };

  // Bracket 4, 3 lands and no cheap ramp: a mulligan as a first seven, a judgment call as a free
  // seven. The calls below meet, in order: first, free, first, first, free.
  it("counts matched and missed calls, and judgment calls apart", () => {
    const drill = drillOf(aSevenOf({ lands: 3, ramp: 0 }, 4), [
      "mulligan",
      "keep",
      "keep",
      "mulligan",
      "mulligan",
    ]);

    expect(drill.score).toEqual({
      matched: 2,
      missed: 1,
      judgment: 2,
      noRule: 0,
    });
  });
});

describe("the share of calls that matched the guide", () => {
  it.each([
    {
      score: { matched: 3, missed: 1, judgment: 5, noRule: 2 },
      scored: 4,
      share: 0.75,
    },
    {
      score: { matched: 0, missed: 2, judgment: 0, noRule: 0 },
      scored: 2,
      share: 0,
    },
    {
      score: { matched: 0, missed: 0, judgment: 1, noRule: 1 },
      scored: 0,
      share: null,
    },
  ])("is $share of $scored clear verdicts", ({ score, scored, share }) => {
    expect(drillResult(score)).toEqual({ scored, share });
  });
});

describe("dealing the next drill hand", () => {
  // Bracket 4, 3 lands and no cheap ramp: -8.3% against a fresh seven, -1.2% against a six.
  it("deals the free seven after a mulligan, and judges it against a six", () => {
    const deps = seededDeps();
    const first = aDrillOf(aSevenOf({ lands: 3, ramp: 0 }, 4), deps);

    const free = nextDrillHand(answerDrillHand(first, "mulligan"), deps);

    expect(free).toMatchObject({ stage: "freeSeven", answer: null });
    expect(answerDrillHand(free, "keep").answer).toMatchObject({
      outcome: "judgment",
      advice: { stage: "freeSeven", against: "six", marginPct: -1.2 },
    });
  });

  it("deals a first seven of another game after a hand kept", () => {
    const deps = seededDeps();
    const first = aDrillOf(aSevenOf({ lands: 3, ramp: 1 }, 3), deps);

    const next = nextDrillHand(answerDrillHand(first, "keep"), deps);

    expect(next).toMatchObject({
      number: 2,
      stage: "firstSeven",
      answer: null,
    });
  });

  // The guide publishes no table for six cards, so the drill never goes there.
  it.each(["keep", "mulligan"] as const)(
    "deals a first seven of another game after a %s on the free seven",
    (call) => {
      const deps = seededDeps();
      const first = aDrillOf(aSevenOf({ lands: 3, ramp: 0 }, 4), deps);
      const free = nextDrillHand(answerDrillHand(first, "mulligan"), deps);

      const next = nextDrillHand(answerDrillHand(free, call), deps);

      expect(next).toMatchObject({ stage: "firstSeven", answer: null });
      expect(next.hand).toHaveLength(7);
    }
  );

  it("shuffles the whole main deck again", () => {
    const deps = seededDeps();
    const deck = aCommanderDeck(cards(40, spell, "Giant"), 3);
    const first = aDrillOf(deck, deps);

    const next = nextDrillHand(answerDrillHand(first, "keep"), deps);

    const names = (hand: readonly DeckCard[]) => hand.map((card) => card.name);
    expect(new Set(names(next.hand)).size).toBe(7);
    expect(names(next.hand)).not.toEqual(names(first.hand));
  });

  it("waits for the call before it deals again", () => {
    const deps = seededDeps();
    const drill = aDrillOf(aSevenOf({ lands: 3, ramp: 1 }, 3), deps);

    expect(nextDrillHand(drill, deps)).toBe(drill);
  });
});

// CR 103.5c: a two-player Commander game has no free mulligan, so the first seven is followed by a
// six, for which the guide has no table.
describe("drilling for a two-player game", () => {
  /** Bracket 4, 3 lands and no cheap ramp: -8.3% against a fresh seven, -1.2% against a six. */
  const twoPlayerDrill = (deps = seededDeps()): KeepDrill => {
    const deck = aSevenOf({ lands: 3, ramp: 0 }, 4);
    const drill = startKeepDrill(deck, deps, { multiplayer: false });
    if (drill === null) throw new Error("the main deck has no seven cards");
    return drill;
  };

  it("judges the first seven against going to six", () => {
    expect(answerDrillHand(twoPlayerDrill(), "keep").answer).toEqual({
      call: "keep",
      outcome: "judgment",
      advice: {
        kind: "bracket",
        verdict: "judgment",
        bracket: 4,
        stage: "firstSeven",
        against: "six",
        marginPct: -1.2,
      },
    });
  });

  it("deals the first seven of another game after a mulligan, never a free seven", () => {
    const deps = seededDeps();
    const called = answerDrillHand(twoPlayerDrill(deps), "mulligan");

    expect(nextDrillStage(called)).toBe("firstSeven");
    expect(nextDrillHand(called, deps)).toMatchObject({
      number: 2,
      stage: "firstSeven",
      answer: null,
    });
  });

  it("stays a two-player drill from one hand to the next", () => {
    const deps = seededDeps();
    const next = nextDrillHand(
      answerDrillHand(twoPlayerDrill(deps), "keep"),
      deps
    );

    expect(answerDrillHand(next, "keep").answer?.advice).toMatchObject({
      against: "six",
    });
  });
});
