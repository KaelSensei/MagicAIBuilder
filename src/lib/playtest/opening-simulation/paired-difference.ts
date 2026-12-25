/**
 * How far apart two lists of a deck are on one figure, and whether a run can tell (I-21
 * requirements 4.2 and 4.3).
 *
 * Context: playtest, the opening simulation. Pure. Both lists play the same shuffles, game by
 * game, so most games end alike and say nothing about the gap; it rests on the games where one
 * list did it and the other did not. The test is McNemar's (Q. McNemar, "Note on the sampling
 * error of the difference between correlated proportions or percentages", Psychometrika 12
 * (1947), 153–157) with Edwards' continuity correction, which keeps it as strict as the exact
 * binomial test even on a dozen such games.
 *
 * A comparison shows up to 27 figures at once, and luck alone would push one of them past an
 * ordinary 95% bar in most runs. So the 5% is shared between them (Bonferroni's correction): in
 * fewer than 5 runs in 100 does luck alone produce any "difference" anywhere in the table.
 *
 * The range holds every gap the run does not rule out by that same test, so a gap is called a
 * difference exactly when its range leaves out zero. It is Tango's score interval (T. Tango,
 * "Equivalence test and confidence interval for the difference in proportions for the
 * paired-sample design", Statistics in Medicine 17 (1998), 891–908), which stays right when only
 * a handful of games parted, all on one side: what one card changed in a deck looks like.
 *
 * Only the four operations and `Math.sqrt` are used, which every engine rounds the same way.
 * Not responsible for: the games (`compare-openings.ts`) or the words on screen.
 *
 * @module playtest/opening-simulation/paired-difference
 */

/**
 * The most figures a comparison shows: three hands, then the lands and five colours on each of
 * four turns. Every comparison takes this bar, so that a verdict does not depend on its table.
 */
export const MOST_FIGURES_COMPARED = 27;

/** Standard normal quantile of 1 − 0.05 / (2 × 27): the bar a figure must clear. */
const Z_FAMILY = 3.1130172634086897;

/** Standard normal quantile of 0.8: a real gap is to be found four times out of five. */
const Z_POWER = 0.8416212335729144;

/** In how many games the two lists parted, one way and the other. */
export interface PartedGames {
  /** Games where the current deck did it and the saved version did not */
  readonly onlyCurrent: number;
  /** Games where the saved version did it and the current deck did not */
  readonly onlyVersion: number;
  /** Games played by each list, at least one */
  readonly games: number;
}

/** What a run can say about a gap. */
export type GapVerdict =
  /** The current deck does it more often, or less often, than the saved version */
  | { readonly kind: "more" }
  | { readonly kind: "less" }
  | {
      readonly kind: "not-distinguishable";
      /**
       * Games that would show a real gap of the size seen four times out of five; null when the
       * run saw no gap at all
       */
      readonly gamesNeeded: number | null;
    };

/** The gap between two shares, current deck minus saved version, in −1 to 1. */
export interface PairedDifference {
  readonly gap: number;
  /** Lower end of the range the run can vouch for */
  readonly low: number;
  /** Upper end of that range */
  readonly high: number;
  readonly verdict: GapVerdict;
}

/** Halvings that find an end of the range: past the 52 bits of a double's fraction, none helps. */
const HALVINGS = 52;

/**
 * Whether a run leaves room for a true gap: the lead it saw lies within the bar of the lead that
 * gap would give. The spread is worked out as if the gap were true, from the most likely share of
 * games that part for the saved version (Tango's constrained estimate, the root of a quadratic).
 * For a gap of zero it is √(onlyCurrent + onlyVersion): McNemar's test.
 */
function leavesRoomFor(
  gap: number,
  { onlyCurrent, onlyVersion, games }: PartedGames
): boolean {
  const lead = onlyCurrent - onlyVersion;
  const a = 2 * games;
  const b = (2 * games - lead) * gap - onlyCurrent - onlyVersion;
  const c = -onlyVersion * gap * (1 - gap);
  const versionShare = (Math.sqrt(b * b - 4 * a * c) - b) / (2 * a);
  const variance = games * (2 * versionShare + gap * (1 - gap));
  // The 1 is the continuity correction: games come whole. Rounding may take a zero below zero.
  const reach = Z_FAMILY * Math.sqrt(Math.max(0, variance)) + 1;
  return Math.abs(lead - games * gap) <= reach;
}

/**
 * The last gap the run leaves room for, from the one it saw towards −1 or 1. When even the limit
 * has room, the halvings close in on it.
 */
function endOfRange(parted: PartedGames, limit: -1 | 1): number {
  let inside = (parted.onlyCurrent - parted.onlyVersion) / parted.games;
  let outside: number = limit;
  for (let halving = 0; halving < HALVINGS; halving += 1) {
    const middle = (inside + outside) / 2;
    if (leavesRoomFor(middle, parted)) inside = middle;
    else outside = middle;
  }
  return inside;
}

/** The verdict on a run: a difference once it leaves no room for a gap of zero. */
function verdictOn(parted: PartedGames): GapVerdict {
  const { onlyCurrent, onlyVersion, games } = parted;
  const lead = onlyCurrent - onlyVersion;
  if (!leavesRoomFor(0, parted)) return { kind: lead > 0 ? "more" : "less" };
  if (lead === 0) return { kind: "not-distinguishable", gamesNeeded: null };
  const bar = Z_FAMILY + Z_POWER;
  const timesMore = (bar * bar * (onlyCurrent + onlyVersion)) / (lead * lead);
  return {
    kind: "not-distinguishable",
    gamesNeeded: Math.ceil(games * timesMore),
  };
}

/**
 * Compares two lists on one figure, from the games where they parted.
 *
 * @example
 * pairedDifference({ onlyCurrent: 150, onlyVersion: 30, games: 10_000 });
 * // → { gap: 0.012, low: ≈ 0.0080, high: ≈ 0.0166, verdict: { kind: "more" } }
 *
 * @param parted - the games where only one of the two did it, and the games played
 * @returns the gap, its range and the verdict
 */
export function pairedDifference(parted: PartedGames): PairedDifference {
  return {
    gap: (parted.onlyCurrent - parted.onlyVersion) / parted.games,
    low: endOfRange(parted, -1),
    high: endOfRange(parted, 1),
    verdict: verdictOn(parted),
  };
}
