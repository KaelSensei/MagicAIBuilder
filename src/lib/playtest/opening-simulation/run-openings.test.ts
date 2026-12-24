/**
 * Running the simulation without freezing the page (I-21 requirement 5.2, kept to what slices 2
 * and 3 need): the games are played in short parts with a pause between them, and a run that is
 * stopped plays nothing more and reports nothing.
 */
import { describe, expect, it } from "vitest";
import { startOpenings } from "./play-openings";
import { GAMES_PER_PART, runOpenings, SIMULATED_GAMES } from "./run-openings";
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

describe("runOpenings", () => {
  it("plays every game and reports what one uninterrupted run would", async () => {
    const whole = startOpenings({ library: LIBRARY, policy: 3, seed: 7 });
    whole.play(SIMULATED_GAMES);
    const report = await runOpenings({
      library: LIBRARY,
      policy: 3,
      seed: 7,
      signal: new AbortController().signal,
      pause: () => Promise.resolve(),
    });
    expect(report).toEqual(whole.report());
  });

  it("lets the page breathe before each short part", async () => {
    let pauses = 0;
    await runOpenings({
      library: LIBRARY,
      policy: 3,
      seed: 7,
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
    const report = await runOpenings({
      library: LIBRARY,
      policy: 3,
      seed: 7,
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
    const run = runOpenings({
      library: LIBRARY,
      policy: 3,
      seed: 7,
      signal: stop.signal,
    });
    // A click handler runs as a task of its own: the run must leave room for this one.
    setTimeout(() => stop.abort(), 0);
    await expect(run).resolves.toBeNull();
  });
});
