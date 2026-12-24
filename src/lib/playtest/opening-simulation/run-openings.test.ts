/**
 * Running the simulation without freezing the page (I-21 requirement 5.2, kept to what slices 2
 *, 3 and 5 need): the games are played in short parts with a pause between them, and a run that is
 * stopped plays nothing more and reports nothing.
 */
import { describe, expect, it } from "vitest";
import { startComparison } from "./compare-openings";
import { startOpenings } from "./play-openings";
import {
  GAMES_PER_PART,
  runComparison,
  runOpenings,
  SIMULATED_GAMES,
} from "./run-openings";
import type { SimulatedCard, SimulatedLibrary } from "./simulated-library";

const LIBRARY: SimulatedLibrary = {
  cards: Array.from({ length: 60 }, (_, index): SimulatedCard =>
    index < 24
      ? { kind: "land", colours: ["R"] }
      : { kind: "spell", manaValue: 2, isCheapRamp: false }
  ),
  lands: 24,
  colours: ["R"],
  spellsThatCanBeLands: [],
  landsWithoutKnownColour: [],
  table: "two-player",
  firstMulliganFree: false,
};

const SETUP = { library: LIBRARY, policy: "lands", seed: 7 } as const;

/** The same deck with four lands fewer. */
const VERSION: SimulatedLibrary = {
  ...LIBRARY,
  cards: LIBRARY.cards.map((card, index) =>
    index < 20 || card.kind === "spell"
      ? card
      : { kind: "spell", manaValue: 3, isCheapRamp: false }
  ),
  lands: 20,
};

describe("runComparison", () => {
  it("plays every game with both lists and reports what one uninterrupted run would", async () => {
    const setup = { ...SETUP, version: VERSION };
    const whole = startComparison(setup);
    whole.play(SIMULATED_GAMES);
    const report = await runComparison(setup, {
      signal: new AbortController().signal,
      pause: () => Promise.resolve(),
    });
    expect(report).toEqual(whole.report());
  });

  it("reports nothing once it is told to stop", async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(
      runComparison({ ...SETUP, version: VERSION }, { signal: stop.signal })
    ).resolves.toBeNull();
  });
});

describe("runOpenings", () => {
  it("plays every game and reports what one uninterrupted run would", async () => {
    const whole = startOpenings(SETUP);
    whole.play(SIMULATED_GAMES);
    const report = await runOpenings(SETUP, {
      signal: new AbortController().signal,
      pause: () => Promise.resolve(),
    });
    expect(report).toEqual(whole.report());
  });

  it("lets the page breathe before each short part", async () => {
    let pauses = 0;
    await runOpenings(SETUP, {
      signal: new AbortController().signal,
      pause: () => {
        pauses += 1;
        return Promise.resolve();
      },
    });
    expect(pauses).toBe(SIMULATED_GAMES / GAMES_PER_PART);
  });

  it("stops at the next pause once it is told to, and reports nothing", async () => {
    const stop = new AbortController();
    let pauses = 0;
    const report = await runOpenings(SETUP, {
      signal: stop.signal,
      pause: () => {
        pauses += 1;
        if (pauses === 3) stop.abort();
        return Promise.resolve();
      },
    });
    expect(report).toBeNull();
    expect(pauses).toBe(3);
  });

  it("gives the browser's other tasks a turn between two parts by default", async () => {
    const stop = new AbortController();
    const run = runOpenings(SETUP, {
      signal: stop.signal,
    });
    // A click handler runs as a task of its own: the run must leave room for this one.
    setTimeout(() => stop.abort(), 0);
    await expect(run).resolves.toBeNull();
  });
});
