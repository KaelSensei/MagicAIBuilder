/**
 * The comparison of two lists on the same shuffles (I-21 slice 5, requirements 4.1 to 4.3): its
 * gaps agree with the exact chances, a real change is found, and luck is not taken for one.
 */
import { describe, expect, it } from "vitest";
import {
  startComparison,
  type ComparedFigure,
  type ComparisonReport,
  type FigureComparison,
} from "./compare-openings";
import { startOpenings } from "./play-openings";
import type { SimulatedLibrary } from "./simulated-library";
import {
  aLibrary,
  COMMANDER,
  exactIsland,
  exactKeepRate,
  exactLandDrops,
  range,
  type Mix,
} from "./testing/exact-openings";

const SEED = 20261224;
const GAMES = 10_000;

/** The hands of a multiplayer game, whose first mulligan is free (CR 103.5c). */
const SIZES = [7, 7, 6, 5];

const withForests = (forests: number): Mix => ({ ...COMMANDER, forests });

function comparisonOf(
  library: SimulatedLibrary,
  version: SimulatedLibrary,
  { seed = SEED, games = GAMES } = {}
): ComparisonReport {
  const comparison = startComparison({
    library,
    version,
    policy: "lands",
    seed,
  });
  comparison.play(games);
  return comparison.report();
}

const isCalledDifferent = ({ difference }: FigureComparison): boolean =>
  difference.verdict.kind !== "not-distinguishable";

/** The figure's comparison, found by what it counts. */
function find(
  report: ComparisonReport,
  figure: Partial<ComparedFigure>
): FigureComparison {
  const found = report.figures.find((candidate) =>
    Object.entries(figure).every(
      ([key, value]) =>
        new Map(Object.entries(candidate.figure)).get(key) === value
    )
  );
  if (!found) throw new Error(`no figure ${JSON.stringify(figure)}`);
  return found;
}

/** The exact chance of a figure for a mix, under "2 to 5 lands". */
function exactChance(mix: Mix, figure: ComparedFigure): number {
  switch (figure.kind) {
    case "kept": {
      const sentBack = SIZES.slice(0, figure.mulligans + 1).reduce(
        (chance, size) => chance * (1 - exactKeepRate(mix, size)),
        1
      );
      return 1 - sentBack;
    }
    case "land-drop":
      return exactLandDrops(mix, SIZES, figure.turn, figure.turn);
    case "colour":
      return exactIsland(mix, SIZES, figure.turn);
  }
  const exhaustive: never = figure;
  return exhaustive;
}

describe("startComparison", () => {
  it("compares the hands, the land drops and each colour both lists ask for", () => {
    const { games, figures } = comparisonOf(
      aLibrary(COMMANDER),
      aLibrary(withForests(20)),
      { games: 100 }
    );
    expect(games).toBe(100);
    expect(figures.map(({ figure }) => figure)).toEqual([
      { kind: "kept", mulligans: 0, size: 7 },
      { kind: "kept", mulligans: 1, size: 7 },
      { kind: "kept", mulligans: 2, size: 6 },
      ...[2, 3, 4, 5].map((turn) => ({ kind: "land-drop", turn })),
      ...["U", "G"].flatMap((colour) =>
        [2, 3, 4, 5].map((turn) => ({ kind: "colour", colour, turn }))
      ),
    ]);
  });

  it("gives the current deck the shares a run of its own gives with that seed", () => {
    const library = aLibrary(COMMANDER);
    const alone = startOpenings({ library, policy: "lands", seed: SEED });
    alone.play(GAMES);
    const { hands, landDrops, colours } = alone.report();
    const report = comparisonOf(library, aLibrary(withForests(20)));
    const shareOf = (figure: Partial<ComparedFigure>) =>
      find(report, figure).current;
    expect(shareOf({ kind: "kept", mulligans: 0 })).toEqual(hands[0].kept);
    expect(shareOf({ kind: "land-drop", turn: 4 })).toEqual(landDrops[2].share);
    expect(shareOf({ kind: "colour", colour: "G", turn: 2 })).toEqual(
      colours[1].turns[0].share
    );
  });

  it("gives the saved version its own shares too, and the gap between the two", () => {
    const version = aLibrary(withForests(20));
    const alone = startOpenings({
      library: version,
      policy: "lands",
      seed: SEED,
    });
    alone.play(GAMES);
    const compared = find(comparisonOf(aLibrary(COMMANDER), version), {
      kind: "land-drop",
      turn: 5,
    });
    expect(compared.version).toEqual(alone.report().landDrops[3].share);
    expect(compared.difference.gap).toBeCloseTo(
      compared.current.share - compared.version.share,
      12
    );
  });

  it("repeats itself with the same seed", () => {
    const lists = [aLibrary(COMMANDER), aLibrary(withForests(20))] as const;
    const once = comparisonOf(...lists, { games: 1_000 });
    expect(comparisonOf(...lists, { games: 1_000 })).toEqual(once);
    expect(comparisonOf(...lists, { games: 1_000, seed: 1 })).not.toEqual(once);
  });

  it("tells a deck of 40 lands from one of 30, both ways", () => {
    const forty = aLibrary(withForests(28));
    const thirty = aLibrary(withForests(18));
    const turn5 = { kind: "land-drop", turn: 5 } as const;
    expect(
      find(comparisonOf(forty, thirty), turn5).difference.verdict.kind
    ).toBe("more");
    expect(
      find(comparisonOf(thirty, forty), turn5).difference.verdict.kind
    ).toBe("less");
  });

  it("finds a single land added in place of a spell, which only paired games can", () => {
    const { current, version, difference } = find(
      comparisonOf(aLibrary(withForests(25)), aLibrary(COMMANDER), {
        games: 2_000,
      }),
      { kind: "land-drop", turn: 4 }
    );
    expect(difference.verdict.kind).toBe("more");
    // Read as two separate samples, the two shares cannot be told apart: their ranges overlap.
    expect(version.high).toBeGreaterThan(current.low);
  });

  it("sees no difference at all between a list and itself", () => {
    const library = aLibrary(COMMANDER);
    for (const { difference } of comparisonOf(library, library).figures)
      expect(difference).toMatchObject({
        gap: 0,
        verdict: { kind: "not-distinguishable", gamesNeeded: null },
      });
  });

  it("takes luck for a difference in no more than 5 runs in 100", () => {
    // The same cards in another order are the same deck, but every shuffle deals them otherwise.
    const library = aLibrary(COMMANDER);
    const shuffledOtherwise = {
      ...library,
      cards: [...library.cards].reverse(),
    };
    const seeds = range(1, 200);
    const fooled = seeds.filter((seed) =>
      comparisonOf(library, shuffledOtherwise, {
        seed,
        games: 400,
      }).figures.some(isCalledDifferent)
    );
    expect(fooled.length).toBeLessThanOrEqual(seeds.length * 0.05);
  });

  it("holds every exact gap within its range, in 95 comparisons out of 100", () => {
    const mixes = [COMMANDER, withForests(20)] as const;
    const [library, version] = mixes.map((mix) => aLibrary(mix));
    // The oracle works the Islands out, not the Forests.
    const exactGaps = comparisonOf(library, version, { games: 1 })
      .figures.map(({ figure }) => figure)
      .filter((figure) => figure.kind !== "colour" || figure.colour === "U")
      .map((figure) => ({
        figure,
        gap: exactChance(mixes[0], figure) - exactChance(mixes[1], figure),
      }));
    const seeds = range(1, 100);
    const missed = seeds.filter((seed) => {
      const report = comparisonOf(library, version, { seed, games: 1_000 });
      return exactGaps.some(({ figure, gap }) => {
        const { low, high } = find(report, figure).difference;
        return gap < low || gap > high;
      });
    });
    expect(missed.length).toBeLessThanOrEqual(5);
  });

  it("reads each colour from its own place in either list", () => {
    const library = aLibrary(COMMANDER);
    const otherOrder = aLibrary(COMMANDER, { colours: ["W", "G", "U"] });
    const report = comparisonOf(library, otherOrder, { games: 500 });
    for (const { difference } of report.figures) expect(difference.gap).toBe(0);
    expect(report.coloursOfOneList).toEqual(["W"]);
  });

  it("names the colours one list only asks for instead of comparing them", () => {
    const blueGreen = aLibrary(COMMANDER);
    const green = aLibrary(COMMANDER, { colours: ["G"] });
    for (const report of [
      comparisonOf(blueGreen, green, { games: 10 }),
      comparisonOf(green, blueGreen, { games: 10 }),
    ]) {
      expect(report.coloursOfOneList).toEqual(["U"]);
      expect(
        report.figures.filter(
          ({ figure }) => figure.kind === "colour" && figure.colour === "U"
        )
      ).toEqual([]);
    }
  });

  it("has one hand fewer to compare when no mulligan is free", () => {
    const duel = aLibrary(COMMANDER, {
      firstMulliganFree: false,
      table: "two-player",
    });
    const kept = comparisonOf(duel, duel, { games: 10 }).figures.flatMap(
      ({ figure }) => (figure.kind === "kept" ? [figure.size] : [])
    );
    expect(kept).toEqual([7, 6]);
  });

  it("gives no figure before any game", () => {
    const library = aLibrary(COMMANDER);
    expect(comparisonOf(library, library, { games: 0 }).figures).toEqual([]);
  });
});
