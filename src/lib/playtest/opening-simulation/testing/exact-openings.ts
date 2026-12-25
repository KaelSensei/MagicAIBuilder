/**
 * The opening simulation's figures worked out exactly, with the hypergeometric distribution instead
 * of a shuffle, and the libraries they are worked out for. The tests of a run and of a comparison
 * hold the simulation to them.
 *
 * Context: playtest, the opening simulation (testing). The keep rule here is "2 to 5 lands", written
 * a second time on purpose: an oracle that called `keepsHand` would agree with any bug in it.
 *
 * @module playtest/opening-simulation/testing/exact-openings
 */
import { binomial } from "@/lib/deck/binomial";
import type { PipColor } from "@/lib/deck/mana-alignment";
import type {
  SimulatedCard,
  SimulatedLibrary,
} from "@/lib/playtest/opening-simulation/simulated-library";

/** What a test library holds: its Islands, its Forests, and its size. */
export interface Mix {
  readonly size: number;
  readonly islands: number;
  readonly forests: number;
  /** Its ramp costing 2 or less, which the bracket policies count */
  readonly ramp: number;
}

/** 99 cards with 36 lands, the library of the Draw odds examples (I-97). */
export const COMMANDER: Mix = { size: 99, islands: 12, forests: 24, ramp: 11 };

const land = (colour: PipColor): SimulatedCard => ({
  kind: "land",
  colours: [colour],
});

/** A library of a mix: its Islands, its Forests, then spells of mana value 1 to 6, ramp first. */
export function aLibrary(
  mix: Mix,
  overrides: Partial<SimulatedLibrary> = {}
): SimulatedLibrary {
  const lands = mix.islands + mix.forests;
  return {
    cards: Array.from({ length: mix.size }, (_, index): SimulatedCard => {
      if (index < mix.islands) return land("U");
      if (index < lands) return land("G");
      return {
        kind: "spell",
        manaValue: 1 + (index % 6),
        isCheapRamp: index < lands + mix.ramp,
      };
    }),
    lands,
    colours: ["U", "G"],
    spellsThatCanBeLands: [],
    landsWithoutKnownColour: [],
    table: "multiplayer",
    firstMulliganFree: true,
    ...overrides,
  };
}

/** Chance that `drawn` cards hold exactly `hits` of the `matching` among `size`. */
export function chanceOf(
  hits: number,
  drawn: number,
  matching: number,
  size: number
): number {
  return (
    (binomial(matching, hits) * binomial(size - matching, drawn - hits)) /
    binomial(size, drawn)
  );
}

/** The whole numbers from one to the other, both included. */
export const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** The sum of a list. */
export const sum = (values: readonly number[]) =>
  values.reduce((a, b) => a + b, 0);

/** Lands left after bottoming: three at first, more only when spells run out. */
export const landsLeft = (lands: number, size: number) =>
  size === 7 ? lands : Math.max(Math.min(lands, 3), size - (7 - lands));

const isKept = (landsInHand: number, size: number) =>
  size === 5 || (landsInHand >= 2 && landsInHand <= 5);

/** Chance that a hand of a size is kept, over the lands of its seven cards. */
export function exactKeepRate(mix: Mix, size: number): number {
  const lands = mix.islands + mix.forests;
  return sum(
    range(0, 7)
      .filter((dealt) => isKept(landsLeft(dealt, size), size))
      .map((dealt) => chanceOf(dealt, 7, lands, mix.size))
  );
}

/**
 * Chance of an outcome over whole games: the chance to reach each hand size, times the chance the
 * hand is kept with these Islands and Forests, times the outcome's chance from there.
 */
function exactOverGames(
  mix: Mix,
  sizes: readonly number[],
  outcome: (islands: number, forests: number, size: number) => number
): number {
  let reached = 1;
  let total = 0;
  for (const size of sizes) {
    for (const islands of range(0, 7)) {
      for (const forests of range(0, 7 - islands)) {
        const dealt = islands + forests;
        if (!isKept(landsLeft(dealt, size), size)) continue;
        const spells = mix.size - mix.islands - mix.forests;
        const chance =
          (binomial(mix.islands, islands) *
            binomial(mix.forests, forests) *
            binomial(spells, 7 - dealt)) /
          binomial(mix.size, 7);
        total += reached * chance * outcome(islands, forests, size);
      }
    }
    reached *= 1 - exactKeepRate(mix, size);
  }
  return total;
}

/** Chance of a land drop on every turn up to `turn`: that many lands seen. */
export function exactLandDrops(
  mix: Mix,
  sizes: readonly number[],
  turn: number,
  draws: number
): number {
  const lands = mix.islands + mix.forests;
  return exactOverGames(mix, sizes, (islands, forests, size) => {
    const dealt = islands + forests;
    const needed = Math.max(0, turn - landsLeft(dealt, size));
    return sum(
      range(needed, draws).map((hits) =>
        chanceOf(hits, draws, lands - dealt, mix.size - 7)
      )
    );
  });
}

/** Chance of an Island seen by `draws` draws: one minus none kept and none drawn. */
export function exactIsland(
  mix: Mix,
  sizes: readonly number[],
  draws: number
): number {
  return exactOverGames(mix, sizes, (islands, forests, size) => {
    const dealt = islands + forests;
    const kept = landsLeft(dealt, size);
    const noneKept = binomial(forests, kept) / binomial(dealt, kept);
    const noneDrawn = chanceOf(0, draws, mix.islands - islands, mix.size - 7);
    return 1 - noneKept * noneDrawn;
  });
}
