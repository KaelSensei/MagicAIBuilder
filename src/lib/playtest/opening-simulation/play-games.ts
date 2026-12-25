/**
 * The games of the opening simulation, one at a time: a shuffle, mulligans by the policy, then a
 * card a turn, and what the hand and the lands came to (I-21 requirements 1.4, 2.1 and 3.4).
 *
 * Context: playtest, the opening simulation. The seed gives each game a seed of its own, so game
 * number N starts from the same shuffle for two lists of a deck, however many mulligans either
 * took before it. That is what lets a comparison look at the games in pairs, where a change of one
 * card stands out from luck with far fewer games (common random numbers, I-21's open question on
 * the test). Mulligans follow the game's rules (`keptOpeningHandSize`, CR 103.5 and 103.5c) and
 * draws the table's (`cardsDrawnBy`, CR 103.8).
 * Not responsible for: counting games (`play-openings.ts`, `compare-openings.ts`).
 *
 * @module playtest/opening-simulation/play-games
 */
import { cardsDrawnBy } from "@/lib/deck/cards-drawn";
import { OPENING_HAND_SIZE } from "@/lib/deck/game-constants";
import { keptOpeningHandSize } from "@/lib/playtest/engine/mulligan";
import type { RandomSource } from "@/lib/playtest/engine/ports";
import {
  createSeededRandom,
  mulberry32,
} from "@/lib/playtest/engine/seeded-rng";
import { shuffleCards } from "@/lib/playtest/engine/shuffle";
import {
  handAfterBottoming,
  keepsHand,
  SMALLEST_HAND,
  type KeepPolicy,
} from "./keep-policy";
import {
  LAST_SIMULATED_TURN,
  type SimulatedCard,
  type SimulatedLibrary,
} from "./simulated-library";

/** The first turn reported: I-21 requirement 2.1 asks for turns 2, 3, 4 and 5. */
const FIRST_REPORTED_TURN = 2;

/** The turns every figure but the hands is given for. */
export const REPORTED_TURNS: readonly number[] = Array.from(
  { length: LAST_SIMULATED_TURN - FIRST_REPORTED_TURN + 1 },
  (_, index) => FIRST_REPORTED_TURN + index
);

/** What decides every figure of a simulation. */
export interface OpeningsSetup {
  /** The deck as `readLibrary` reads it, with its table's rules */
  readonly library: SimulatedLibrary;
  /** Which hands are kept */
  readonly policy: KeepPolicy;
  readonly seed: number;
}

/** What one game came to; the lists follow {@link REPORTED_TURNS}. */
export interface GameOutcome {
  /** Mulligans taken before the hand that was kept */
  readonly mulligans: number;
  /** By turn N, whether N lands had been drawn: a land drop on every turn so far (CR 305.2) */
  readonly landDrops: readonly boolean[];
  /** For each colour of the library, by each turn, whether a land that makes it had been drawn */
  readonly colours: readonly (readonly boolean[])[];
}

/** An opening hand the policy kept, and the cards that will be drawn next, in order. */
interface Opening {
  readonly mulligans: number;
  readonly hand: readonly SimulatedCard[];
  readonly nextDraws: readonly SimulatedCard[];
}

/**
 * The size of every hand a game may deal, from no mulligan to the smallest hand.
 *
 * @param firstMulliganFree - whether CR 103.5c gives a second hand of seven
 */
export function handSizes(firstMulliganFree: boolean): readonly number[] {
  const sizes: number[] = [];
  let size = OPENING_HAND_SIZE;
  while (size > SMALLEST_HAND) {
    // One size is recorded per hand dealt, so their number is the mulligans taken.
    size = keptOpeningHandSize({
      mulliganCount: sizes.length,
      firstMulliganFree,
    });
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

/**
 * Prepares the games of a setup.
 *
 * @param setup - the library, the mulligan policy and the seed
 * @returns a function that plays the next game; the same setup gives the same games in the same
 *   order, and two setups that share a seed start each game from the same random numbers
 */
export function openingGames(setup: OpeningsSetup): () => GameOutcome {
  const { library } = setup;
  const gameSeeds = mulberry32(setup.seed);
  const sizes = handSizes(library.firstMulliganFree);
  const drawsByTurn = REPORTED_TURNS.map(
    (turn) =>
      cardsDrawnBy({ kind: "turn", turn }, library.table) - OPENING_HAND_SIZE
  );

  return () => {
    const { mulligans, hand, nextDraws } = dealOpening(
      setup,
      sizes,
      createSeededRandom(gameSeeds())
    );
    const landsByTurn = drawsByTurn.map((draws) =>
      [...hand, ...nextDraws.slice(0, draws)].flatMap((card) =>
        card.kind === "land" ? [card] : []
      )
    );
    return {
      mulligans,
      landDrops: landsByTurn.map(
        (lands, index) => lands.length >= REPORTED_TURNS[index]
      ),
      colours: library.colours.map((colour) =>
        landsByTurn.map((lands) =>
          lands.some((land) => land.colours.includes(colour))
        )
      ),
    };
  };
}
