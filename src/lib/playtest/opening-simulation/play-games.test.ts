/**
 * One game of the opening simulation at a time (I-21 requirement 4.1): game number N starts from
 * the same shuffle for every setup that shares a seed, which is what a comparison relies on.
 */
import { describe, expect, it } from "vitest";
import { handSizes, openingGames } from "./play-games";
import { aLibrary, COMMANDER, range } from "./testing/exact-openings";

const GAMES = range(1, 500);

describe("handSizes", () => {
  it("characterization: goes from seven cards down to five, one fewer a mulligan (CR 103.5)", () => {
    expect(handSizes(false)).toEqual([7, 6, 5]);
  });

  it("characterization: gives a second seven when the first mulligan is free (CR 103.5c)", () => {
    expect(handSizes(true)).toEqual([7, 7, 6, 5]);
  });
});

describe("openingGames", () => {
  it("starts each game from the same shuffle, however many mulligans came before it", () => {
    const library = aLibrary(COMMANDER);
    const nextByLands = openingGames({ library, policy: "lands", seed: 7 });
    const nextByBracket = openingGames({ library, policy: 3, seed: 7 });
    const pairs = GAMES.map(() => [nextByLands(), nextByBracket()] as const);

    const parted = pairs.filter(([a, b]) => a.mulligans !== b.mulligans);
    const keptAtOnce = pairs.filter(
      ([a, b]) => a.mulligans === 0 && b.mulligans === 0
    );
    // The bracket rule sends back far more first hands, so the pairs part early and often.
    expect(parted.length).toBeGreaterThan(100);
    expect(keptAtOnce.length).toBeGreaterThan(100);
    for (const [byLands, byBracket] of keptAtOnce)
      expect(byBracket).toEqual(byLands);
  });

  it("deals another game each time", () => {
    const next = openingGames({
      library: aLibrary(COMMANDER),
      policy: "lands",
      seed: 7,
    });
    const outcomes = new Set(GAMES.map(() => JSON.stringify(next())));
    expect(outcomes.size).toBeGreaterThan(10);
  });
});
