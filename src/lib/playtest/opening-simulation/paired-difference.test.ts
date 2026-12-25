/**
 * The verdict of a comparison (I-21 requirements 4.2 and 4.3), checked against exact binomial
 * chances rather than against the formula it uses: how often luck alone makes a "difference", and
 * how often a real gap is found with the games the verdict asks for.
 */
import { describe, expect, it } from "vitest";
import {
  MOST_FIGURES_COMPARED,
  pairedDifference,
  type PartedGames,
} from "./paired-difference";

const GAMES = 10_000;

/** The 5% shared between the most figures a comparison shows. */
const LUCK_PER_FIGURE = 0.05 / MOST_FIGURES_COMPARED;

const compare = (onlyCurrent: number, onlyVersion: number, games = GAMES) =>
  pairedDifference({ onlyCurrent, onlyVersion, games });

/** Chance of each count of heads in `tosses` of a coin that lands heads with chance `heads`. */
function binomialChances(tosses: number, heads: number): readonly number[] {
  // The formula below takes the logarithm of 1 − heads.
  if (heads === 1)
    return Array.from({ length: tosses + 1 }, (_, k) => Number(k === tosses));
  const logs = [0];
  for (let k = 1; k <= tosses; k += 1)
    logs.push(logs[k - 1] + Math.log((tosses - k + 1) / k));
  return logs.map((log, k) =>
    Math.exp(log + k * Math.log(heads) + (tosses - k) * Math.log(1 - heads))
  );
}

/** Exact chance of a verdict when `parted` games part, each for the current deck by `chance`. */
function chanceOfVerdict(
  kinds: readonly string[],
  parted: number,
  chance: number,
  games: number
): number {
  return binomialChances(parted, chance).reduce(
    (total, probability, onlyCurrent) =>
      kinds.includes(
        compare(onlyCurrent, parted - onlyCurrent, games).verdict.kind
      )
        ? total + probability
        : total,
    0
  );
}

describe("pairedDifference", () => {
  it("gives the gap as the current deck's share minus the saved version's", () => {
    expect(compare(150, 30).gap).toBeCloseTo(0.012, 12);
    expect(compare(30, 150).gap).toBeCloseTo(-0.012, 12);
  });

  it("says more or less once luck does not explain the gap", () => {
    expect(compare(150, 30).verdict).toEqual({ kind: "more" });
    expect(compare(30, 150).verdict).toEqual({ kind: "less" });
  });

  it.each([1, 5, 11, 12, 13, 20, 50, 137, 400, 1_500, 5_000])(
    "calls luck a difference in no more than its share of the runs, with %i games parted",
    (parted) => {
      const byLuck = chanceOfVerdict(["more", "less"], parted, 0.5, GAMES);
      expect(byLuck).toBeLessThanOrEqual(LUCK_PER_FIGURE);
      // Not needlessly strict either, once games enough have parted for a verdict.
      if (parted >= 400) expect(byLuck).toBeGreaterThan(LUCK_PER_FIGURE / 2);
    }
  );

  it("needs twelve parted games at least, all on one side", () => {
    // The exact chance of twelve on one side is 2 × 0.5¹² = 0.0005, and eleven leave 0.001.
    expect(compare(12, 0).verdict).toEqual({ kind: "more" });
    expect(compare(11, 0).verdict.kind).toBe("not-distinguishable");
  });

  it("gives a range that leaves out zero exactly when it calls a difference", () => {
    for (let onlyCurrent = 0; onlyCurrent <= 120; onlyCurrent += 1)
      for (const onlyVersion of [0, 7, 40, 90]) {
        const { low, high, verdict } = compare(onlyCurrent, onlyVersion);
        const leavesOutZero = low > 0 || high < 0;
        expect(leavesOutZero).toBe(verdict.kind !== "not-distinguishable");
      }
  });

  it("gives the range worked out by hand from Tango's formula", () => {
    // With no game parted for the saved version, the end nearest zero solves
    // 12 − 10,000 g = 3.1130 √(10,000 g (1 − g)) + 1: g = 0.0000395.
    expect(compare(12, 0).low).toBeCloseTo(0.0000395, 7);
    // With no game parted at all, a gap g is left room for while 10,000 g stays under
    // 3.1130 √(10,000 g (1 − g)) + 1: g = 0.00116.
    expect(compare(0, 0).high).toBeCloseTo(0.0011593, 7);
    expect(compare(0, 0).low).toBeCloseTo(-0.0011593, 7);
  });

  it("reads the two lists the other way round as the opposite gap", () => {
    const { low, high } = compare(150, 30);
    const swapped = compare(30, 150);
    expect(swapped.low).toBeCloseTo(-high, 12);
    expect(swapped.high).toBeCloseTo(-low, 12);
  });

  it.each([
    // One card changed: the games that part do so on one side, and they are few.
    { onlyCurrent: 0.003, onlyVersion: 0 },
    { onlyCurrent: 0.018, onlyVersion: 0 },
    { onlyCurrent: 0.02, onlyVersion: 0.002 },
    { onlyCurrent: 0.01, onlyVersion: 0.01 },
    { onlyCurrent: 0.05, onlyVersion: 0.1 },
    { onlyCurrent: 0.3, onlyVersion: 0.01 },
  ])(
    "leaves out the true gap in no more than its share of the runs: $onlyCurrent against $onlyVersion",
    (parts) => {
      const games = 1_000;
      const either = parts.onlyCurrent + parts.onlyVersion;
      const trueGap = parts.onlyCurrent - parts.onlyVersion;
      let missed = 0;
      for (const [parted, chance] of binomialChances(games, either).entries()) {
        if (chance < 1e-7) continue;
        for (const [forCurrent, split] of binomialChances(
          parted,
          parts.onlyCurrent / either
        ).entries()) {
          if (chance * split < 1e-10) continue;
          const { low, high } = compare(forCurrent, parted - forCurrent, games);
          if (trueGap < low || trueGap > high) missed += chance * split;
        }
      }
      expect(missed).toBeLessThanOrEqual(LUCK_PER_FIGURE);
    }
  );

  it("keeps the range between -100 and 100 points", () => {
    expect(compare(50, 0, 50)).toMatchObject({ gap: 1, high: 1 });
    expect(compare(0, 50, 50)).toMatchObject({ gap: -1, low: -1 });
  });

  it.each([
    { onlyCurrent: 110, onlyVersion: 90 },
    { onlyCurrent: 90, onlyVersion: 110 },
    { onlyCurrent: 1_020, onlyVersion: 980 },
    { onlyCurrent: 30, onlyVersion: 15 },
  ])(
    "asks for games enough to find a gap like $onlyCurrent to $onlyVersion four times out of five",
    ({ onlyCurrent, onlyVersion }) => {
      const { verdict } = compare(onlyCurrent, onlyVersion);
      if (verdict.kind !== "not-distinguishable" || !verdict.gamesNeeded)
        throw new Error("the gap should be too small for this run");
      expect(verdict.gamesNeeded).toBeGreaterThan(GAMES);
      const together = onlyCurrent + onlyVersion;
      const found = chanceOfVerdict(
        [onlyCurrent > onlyVersion ? "more" : "less"],
        Math.round((together * verdict.gamesNeeded) / GAMES),
        onlyCurrent / together,
        verdict.gamesNeeded
      );
      expect(found).toBeGreaterThan(0.76);
      expect(found).toBeLessThan(0.84);
    }
  );

  it("asks for a whole number of games", () => {
    const { verdict } = compare(110, 90);
    // (3.1130 + 0.8416)² × 200 / 20² = 7.8196 times the games played, rounded up.
    expect(verdict).toEqual({
      kind: "not-distinguishable",
      gamesNeeded: 78_196,
    });
  });

  it.each<PartedGames>([
    { onlyCurrent: 0, onlyVersion: 0, games: GAMES },
    { onlyCurrent: 40, onlyVersion: 40, games: GAMES },
  ])(
    "asks for no games when the run saw no gap: $onlyCurrent to $onlyVersion",
    (parted) => {
      expect(pairedDifference(parted)).toMatchObject({
        gap: 0,
        verdict: { kind: "not-distinguishable", gamesNeeded: null },
      });
    }
  );
});
