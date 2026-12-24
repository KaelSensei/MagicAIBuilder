/**
 * The seeded simulation of many opening hands and first turns, and its report: how often each
 * hand is kept, how often every land drop is made, and how often each colour is there (I-21
 * slices 2 to 4, requirements 1.2 and 2.1 to 2.3).
 *
 * Context: playtest, the opening simulation. Every game shuffles the library with the bench's
 * seeded generator (`createSeededRandom`, slice 1), takes mulligans by the chosen policy
 * (`keep-policy.ts`) under the game's rules (`keptOpeningHandSize`, CR 103.5 and 103.5c), then
 * draws a card a turn (`cardsDrawnBy`, CR 103.8). The same library, policy and seed always give
 * the same report. Nothing is stored.
 * Not responsible for: reading the deck (`simulated-library.ts`), leaving the page time to breathe
 * (`run-openings.ts`), or a comparison (I-21 slice 5).
 *
 * @module playtest/opening-simulation/play-openings
 */
import { cardsDrawnBy } from "@/lib/deck/cards-drawn";
import { OPENING_HAND_SIZE } from "@/lib/deck/game-constants";
import type { PipColor } from "@/lib/deck/mana-alignment";
import { keptOpeningHandSize } from "@/lib/playtest/engine/mulligan";
import type { RandomSource } from "@/lib/playtest/engine/ports";
import { createSeededRandom } from "@/lib/playtest/engine/seeded-rng";
import { shuffleCards } from "@/lib/playtest/engine/shuffle";
import {
  handAfterBottoming,
  keepsHand,
  SMALLEST_HAND,
  type KeepPolicy,
} from "./keep-policy";
import { observedShare, type ObservedShare } from "./observed-share";
import {
  LAST_SIMULATED_TURN,
  type SimulatedCard,
  type SimulatedLibrary,
} from "./simulated-library";

/** The first turn reported: I-21 requirement 2.1 asks for turns 2, 3, 4 and 5. */
const FIRST_REPORTED_TURN = 2;

const REPORTED_TURNS: readonly number[] = Array.from(
  { length: LAST_SIMULATED_TURN - FIRST_REPORTED_TURN + 1 },
  (_, index) => FIRST_REPORTED_TURN + index
);

/** One of the hands a game may deal: the first seven, or the one after each mulligan. */
export interface HandReport {
  /** Cards kept from it, those for the bottom gone */
  readonly size: number;
  /** Whether it follows the free mulligan (CR 103.5c) */
  readonly isFree: boolean;
  /** Games that dealt it */
  readonly dealt: number;
  /** True for the smallest hand, which the policy keeps whatever it holds */
  readonly alwaysKept: boolean;
  /** How often it was kept; null when no game dealt it, or when it is always kept */
  readonly kept: ObservedShare | null;
}

/** How often something had happened by a turn; the share is null when no game was played. */
export interface TurnReport {
  readonly turn: number;
  readonly share: ObservedShare | null;
}

/** How often a land that makes a colour had been drawn by each turn. */
export interface ColourReport {
  readonly colour: PipColor;
  readonly turns: readonly TurnReport[];
}

/** What a run of the simulation found. */
export interface OpeningReport {
  readonly games: number;
  /** In the order a game deals them */
  readonly hands: readonly HandReport[];
  /** By turn N, how often N lands had been drawn: a land drop on every turn so far (CR 305.2) */
  readonly landDrops: readonly TurnReport[];
  /** One entry per colour the deck asks for, in WUBRG order */
  readonly colours: readonly ColourReport[];
}

/** A simulation under way: games are added to it, and its report covers all of them. */
export interface OpeningSimulation {
  /** Plays that many more games, going on from where the seed's generator stopped. */
  readonly play: (games: number) => void;
  readonly report: () => OpeningReport;
}

/** What decides every figure of a simulation. */
export interface OpeningsSetup {
  /** The deck as `readLibrary` reads it, with its table's rules */
  readonly library: SimulatedLibrary;
  /** Which hands are kept */
  readonly policy: KeepPolicy;
  readonly seed: number;
}

/** An opening hand the policy kept, and the cards that will be drawn next, in order. */
interface Opening {
  readonly mulligans: number;
  readonly hand: readonly SimulatedCard[];
  readonly nextDraws: readonly SimulatedCard[];
}

/** The size of every hand a game may deal, from no mulligan to the smallest hand. */
function handSizes(firstMulliganFree: boolean): readonly number[] {
  const sizes: number[] = [];
  let size = OPENING_HAND_SIZE;
  for (let mulliganCount = 0; size > SMALLEST_HAND; mulliganCount += 1) {
    size = keptOpeningHandSize({ mulliganCount, firstMulliganFree });
    sizes.push(size);
  }
  return sizes;
}

/**
 * Deals hands until the policy keeps one. The cards put on the bottom are never drawn again: the
 * library holds at least the cards the last turn draws (`fewestCardsFor`).
 */
function dealOpening(
  { library, policy }: OpeningsSetup,
  sizes: readonly number[],
  random: RandomSource
): Opening {
  for (let mulligans = 0; ; mulligans += 1) {
    const shuffled = shuffleCards(library.cards, random);
    const hand = handAfterBottoming(
      shuffled.slice(0, OPENING_HAND_SIZE),
      sizes[mulligans]
    );
    const tally = {
      mulliganCount: mulligans,
      firstMulliganFree: library.firstMulliganFree,
    };
    if (keepsHand(policy, hand, tally))
      return { mulligans, hand, nextDraws: shuffled.slice(OPENING_HAND_SIZE) };
  }
}

/** How often `count` in `games` happened, at each reported turn. */
function turnReports(
  counts: readonly number[],
  games: number
): readonly TurnReport[] {
  return REPORTED_TURNS.map((turn, index) => ({
    turn,
    share: observedShare(counts[index], games),
  }));
}

/** The report of each hand, from how many games kept it. */
function handReports(
  sizes: readonly number[],
  keptAfter: readonly number[],
  games: number
): readonly HandReport[] {
  let dealt = games;
  return sizes.map((size, mulligans) => {
    const dealtHere = dealt;
    const kept = keptAfter[mulligans];
    dealt -= kept;
    const alwaysKept = size <= SMALLEST_HAND;
    return {
      size,
      isFree: mulligans > 0 && size === OPENING_HAND_SIZE,
      dealt: dealtHere,
      alwaysKept,
      kept: alwaysKept ? null : observedShare(kept, dealtHere),
    };
  });
}

/**
 * Starts a simulation of a library's opening hands and first turns.
 *
 * @example
 * const simulation = startOpenings({ library, policy: "lands", seed: 482913 });
 * simulation.play(10_000);
 * simulation.report().hands[0].kept; // → { share: 0.78…, low: …, high: …, … }
 *
 * @param setup - the library, the mulligan policy and the seed; the same three give the same report
 * @returns the simulation, with no game played yet
 */
export function startOpenings(setup: OpeningsSetup): OpeningSimulation {
  const { library, seed } = setup;
  const random = createSeededRandom(seed);
  const sizes = handSizes(library.firstMulliganFree);
  const drawsByTurn = REPORTED_TURNS.map(
    (turn) =>
      cardsDrawnBy({ kind: "turn", turn }, library.table) - OPENING_HAND_SIZE
  );
  const keptAfter = sizes.map(() => 0);
  const landDrops = REPORTED_TURNS.map(() => 0);
  const colourCounts = library.colours.map((colour) => ({
    colour,
    counts: REPORTED_TURNS.map(() => 0),
  }));
  let games = 0;

  const playOne = () => {
    const { mulligans, hand, nextDraws } = dealOpening(setup, sizes, random);
    keptAfter[mulligans] += 1;
    for (const [index, turn] of REPORTED_TURNS.entries()) {
      const seen = [...hand, ...nextDraws.slice(0, drawsByTurn[index])];
      const lands = seen.flatMap((card) =>
        card.kind === "land" ? [card] : []
      );
      if (lands.length >= turn) landDrops[index] += 1;
      for (const { colour, counts } of colourCounts)
        if (lands.some((card) => card.colours.includes(colour)))
          counts[index] += 1;
    }
    games += 1;
  };

  return {
    play: (count) => {
      for (let played = 0; played < count; played += 1) playOne();
    },
    report: () => ({
      games,
      hands: handReports(sizes, keptAfter, games),
      landDrops: turnReports(landDrops, games),
      colours: colourCounts.map(({ colour, counts }) => ({
        colour,
        turns: turnReports(counts, games),
      })),
    }),
  };
}
