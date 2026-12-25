/**
 * The seeded simulation of opening hands and first turns (I-21 slices 2 to 4): the same seed
 * gives the same report, and the report agrees with the exact chances of the same policy, worked
 * out with the hypergeometric distribution instead of a shuffle.
 */
import { describe, expect, it } from "vitest";
import { binomial } from "@/lib/deck/binomial";
import type { KeepPolicy } from "./keep-policy";
import type { ObservedShare } from "./observed-share";
import { startOpenings, type OpeningReport } from "./play-openings";
import type { SimulatedLibrary } from "./simulated-library";
import {
  aLibrary,
  chanceOf,
  COMMANDER,
  exactIsland,
  exactKeepRate,
  exactLandDrops,
  landsLeft,
  range,
  sum,
  type Mix,
} from "./testing/exact-openings";

const SEED = 20261224;
const GAMES = 10_000;

function reportOf(
  library: SimulatedLibrary,
  seed = SEED,
  games = GAMES,
  policy: KeepPolicy = "lands"
): OpeningReport {
  const simulation = startOpenings({ library, policy, seed });
  simulation.play(games);
  return simulation.report();
}

const holds = (share: ObservedShare | null, exact: number): boolean =>
  share !== null && share.low <= exact && exact <= share.high;

describe("startOpenings", () => {
  it("reports the same figures and ranges for the same seed and deck", () => {
    const library = aLibrary(COMMANDER);
    expect(reportOf(library)).toEqual(reportOf(library));
  });

  it("reports other figures for another seed", () => {
    const library = aLibrary(COMMANDER);
    expect(reportOf(library, 1)).not.toEqual(reportOf(library, 2));
  });

  it("reports the same figures when the games are played in several parts", () => {
    const library = aLibrary(COMMANDER);
    const inParts = startOpenings({ library, policy: "lands", seed: SEED });
    inParts.play(300);
    inParts.play(1);
    inParts.play(699);
    expect(inParts.report()).toEqual(reportOf(library, SEED, 1_000));
  });

  it("pins the figures of one seed, so a published seed keeps its meaning", () => {
    const report = reportOf(aLibrary(COMMANDER), SEED, 1_000);
    expect(report.games).toBe(1_000);
    expect(countsOf(report)).toMatchInlineSnapshot(`
      {
        "colours": [
          [
            "U",
            737,
            765,
            792,
            821,
          ],
          [
            "G",
            968,
            972,
            979,
            986,
          ],
        ],
        "hands": [
          [
            1000,
            795,
          ],
          [
            205,
            160,
          ],
          [
            45,
            33,
          ],
          [
            12,
            null,
          ],
        ],
        "landDrops": [
          999,
          891,
          719,
          542,
        ],
      }
    `);
  });

  it("deals a free seven, a six and a five after the first hand of a multiplayer game", () => {
    // CR 103.5c: the first mulligan of a multiplayer game puts nothing on the bottom.
    const { hands } = reportOf(aLibrary(COMMANDER));
    expect(hands.map(({ size, isFree }) => [size, isFree])).toEqual([
      [7, false],
      [7, true],
      [6, false],
      [5, false],
    ]);
  });

  it("deals a six right after the first hand when no mulligan is free", () => {
    const { hands } = reportOf(
      aLibrary(COMMANDER, { firstMulliganFree: false, table: "two-player" })
    );
    expect(hands.map(({ size, isFree }) => [size, isFree])).toEqual([
      [7, false],
      [6, false],
      [5, false],
    ]);
  });

  it("deals each next hand to exactly the games that sent the last one back", () => {
    const { hands } = reportOf(aLibrary(COMMANDER));
    expect(hands[0].dealt).toBe(GAMES);
    for (const [index, hand] of hands.slice(1).entries()) {
      const previous = hands[index];
      expect(hand.dealt).toBe(previous.dealt - (previous.kept?.count ?? 0));
    }
  });

  it("gives no keep rate for five cards, which the policy always keeps", () => {
    const five = reportOf(aLibrary(COMMANDER)).hands.at(-1);
    expect(five).toMatchObject({ size: 5, alwaysKept: true, kept: null });
  });

  it("gives no keep rate for a hand no game was dealt", () => {
    const { hands } = reportOf(aLibrary(COMMANDER), SEED, 0);
    expect(hands[1]).toMatchObject({ dealt: 0, kept: null, alwaysKept: false });
  });

  it("covers turns 2 to 5 for the land drops and for each colour asked for", () => {
    const report = reportOf(aLibrary(COMMANDER));
    expect(report.landDrops.map(({ turn }) => turn)).toEqual([2, 3, 4, 5]);
    expect(report.colours.map(({ colour }) => colour)).toEqual(["U", "G"]);
    for (const { turns } of report.colours)
      expect(turns.map(({ turn }) => turn)).toEqual([2, 3, 4, 5]);
  });

  it("holds the exact keep rate of each hand size within its range", () => {
    const { hands } = reportOf(aLibrary(COMMANDER));
    expect(holds(hands[0].kept, exactKeepRate(COMMANDER, 7))).toBe(true);
    expect(holds(hands[1].kept, exactKeepRate(COMMANDER, 7))).toBe(true);
    expect(holds(hands[2].kept, exactKeepRate(COMMANDER, 6))).toBe(true);
  });

  it.each([
    {
      table: "multiplayer",
      firstMulliganFree: true,
      sizes: [7, 7, 6, 5],
      // CR 103.8c: nobody skips the first draw.
      drawsBy: (turn: number) => turn,
    },
    {
      table: "two-player",
      firstMulliganFree: false,
      sizes: [7, 6, 5],
      // CR 103.8a: the starting player skips the first draw.
      drawsBy: (turn: number) => turn - 1,
    },
  ] as const)(
    "agrees with the exact chances of land drops and colours at a $table table",
    ({ table, firstMulliganFree, sizes, drawsBy }) => {
      // Few lands, so that mulligans to six and five weigh on every figure.
      const mix: Mix = { size: 60, islands: 6, forests: 10, ramp: 0 };
      const library = aLibrary(mix, { table, firstMulliganFree });
      const outcomes = range(1, 100).flatMap((seed) => {
        const report = reportOf(library, seed, 400);
        return [
          ...report.landDrops.map(({ turn, share }) =>
            holds(share, exactLandDrops(mix, sizes, turn, drawsBy(turn)))
          ),
          ...report.colours[0].turns.map(({ turn, share }) =>
            holds(share, exactIsland(mix, sizes, drawsBy(turn)))
          ),
        ];
      });
      // A 95% range misses the exact chance about once in 20, and no more than that.
      const covered = outcomes.filter(Boolean).length / outcomes.length;
      expect(covered).toBeGreaterThan(0.92);
      expect(covered).toBeLessThan(0.98);
    }
  );
});

/**
 * The lands a bracket 3 hand is kept with, by its cheap ramp (none, one, two or more), copied by
 * hand from the guide's "By bracket" table: a margin of zero or more is a keep. Five lands with two
 * ramp have no figure there and fall under the 2 to 4 lands kept in every such case.
 */
const BRACKET_3_FIRST_SEVEN = [[], [2, 3, 4], [1, 2, 3, 4]] as const;
const BRACKET_3_FREE_SEVEN = [
  [3, 4],
  [2, 3, 4, 5],
  [1, 2, 3, 4],
] as const;

/** Chance that a seven holds one of the listed land counts with its cheap ramp. */
function exactSevenKept(
  mix: Mix,
  kept: readonly (readonly number[])[]
): number {
  const lands = mix.islands + mix.forests;
  const others = mix.size - lands - mix.ramp;
  return sum(
    range(0, 7).flatMap((dealt) =>
      range(0, 7 - dealt)
        .filter((ramp) => kept[Math.min(ramp, 2)].includes(dealt))
        .map(
          (ramp) =>
            (binomial(lands, dealt) *
              binomial(mix.ramp, ramp) *
              binomial(others, 7 - dealt - ramp)) /
            binomial(mix.size, 7)
        )
    )
  );
}

/** Chance that a hand of six holds 2 to 4 lands once a card has gone to the bottom. */
function exactSixKept(mix: Mix): number {
  const lands = mix.islands + mix.forests;
  return sum(
    range(0, 7)
      .filter((dealt) => landsLeft(dealt, 6) >= 2 && landsLeft(dealt, 6) <= 4)
      .map((dealt) => chanceOf(dealt, 7, lands, mix.size))
  );
}

describe("startOpenings with a bracket's keep rule", () => {
  it.each([
    {
      name: "a multiplayer game, by the table's first seven, then its free seven",
      game: { firstMulliganFree: true, table: "multiplayer" },
      sevens: [BRACKET_3_FIRST_SEVEN, BRACKET_3_FREE_SEVEN],
    },
    {
      // CR 103.5c frees no mulligan here, so a six follows the first seven as it does a free one.
      name: "a duel, by the table's free seven at once",
      game: { firstMulliganFree: false, table: "two-player" },
      sevens: [BRACKET_3_FREE_SEVEN],
    },
  ] as const)("keeps the hands of $name", ({ game, sevens }) => {
    const library = aLibrary(COMMANDER, game);
    const exact = [
      ...sevens.map((kept) => exactSevenKept(COMMANDER, kept)),
      exactSixKept(COMMANDER),
    ];
    const outcomes = range(1, 150).flatMap((seed) => {
      const { hands } = reportOf(library, seed, 400, 3);
      return exact.map((chance, index) => holds(hands[index].kept, chance));
    });
    // A 95% range misses the exact chance about once in 20, and no more than that.
    const covered = outcomes.filter(Boolean).length / outcomes.length;
    expect(covered).toBeGreaterThan(0.92);
    expect(covered).toBeLessThan(0.98);
  });

  it("keeps five cards whatever they hold", () => {
    const { hands } = reportOf(aLibrary(COMMANDER), SEED, GAMES, 3);
    expect(hands.at(-1)).toMatchObject({ size: 5, alwaysKept: true });
  });
});

/** The raw counts of a report, short enough to pin. */
function countsOf(report: OpeningReport) {
  return {
    hands: report.hands.map(({ dealt, kept }) => [dealt, kept?.count ?? null]),
    landDrops: report.landDrops.map(({ share }) => share?.count),
    colours: report.colours.map(({ colour, turns }) => [
      colour,
      ...turns.map(({ share }) => share?.count),
    ]),
  };
}
