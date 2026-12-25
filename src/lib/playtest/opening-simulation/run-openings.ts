/**
 * Runs the opening simulation in the page without freezing it: short parts, with a pause between
 * them in which the browser handles clicks and paints (I-21 requirement 5.2, as far as slices 2,
 * 3 and 5 need it).
 *
 * Context: playtest, the opening simulation. No worker: 10,000 games take about a tenth of a
 * second on the VPS (measured 2026-12-24 under Node 22) and a comparison twice that, so a part
 * lasts a few milliseconds and a worker's own chunk and messages would cost more than they save.
 * Not responsible for: the games (`play-openings.ts`, `compare-openings.ts`), a sample size the
 * player chooses, or a progress bar (I-21 slice 6).
 *
 * @module playtest/opening-simulation/run-openings
 */
import {
  startComparison,
  type ComparisonReport,
  type ComparisonSetup,
} from "./compare-openings";
import type { OpeningsSetup } from "./play-games";
import { startOpenings, type OpeningReport } from "./play-openings";

/**
 * Games in a run, stated on screen: enough for a range of about one point on each side of a share
 * near 50% (I-21, computed 2026-11-09).
 */
export const SIMULATED_GAMES = 10_000;

/** Games between two pauses: a few milliseconds, well inside one frame even on a slow phone. */
export const GAMES_PER_PART = 250;

/** How a run takes its pauses, and how to stop it. */
export interface RunControl {
  /** Aborted to stop the run, as when its panel closes */
  readonly signal: AbortSignal;
  /** Resolves once the page has had its turn; a task of its own unless a test passes another */
  readonly pause?: () => Promise<void>;
}

/** What can be played in parts and reported on. */
interface Simulation<Report> {
  readonly play: (games: number) => void;
  readonly report: () => Report;
}

/** Lets every waiting task of the page run: a click, a key, a paint. */
function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/** Plays {@link SIMULATED_GAMES} games in parts. The pauses do not change the figures. */
async function playInParts<Report>(
  simulation: Simulation<Report>,
  { signal, pause = nextTask }: RunControl
): Promise<Report | null> {
  for (let played = 0; played < SIMULATED_GAMES; played += GAMES_PER_PART) {
    await pause();
    if (signal.aborted) return null;
    simulation.play(GAMES_PER_PART);
  }
  return simulation.report();
}

/**
 * Plays {@link SIMULATED_GAMES} games with one deck.
 *
 * @param setup - the library, the policy and the seed
 * @param control - how to stop
 * @returns the report, or null when the run was stopped: a partial sample is never shown
 */
export function runOpenings(
  setup: OpeningsSetup,
  control: RunControl
): Promise<OpeningReport | null> {
  return playInParts(startOpenings(setup), control);
}

/**
 * Plays {@link SIMULATED_GAMES} games with each of two lists of a deck.
 *
 * @param setup - both libraries, the policy and the seed
 * @param control - how to stop
 * @returns the report, or null when the run was stopped
 */
export function runComparison(
  setup: ComparisonSetup,
  control: RunControl
): Promise<ComparisonReport | null> {
  return playInParts(startComparison(setup), control);
}
