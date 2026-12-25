"use client";
/**
 * One run at a time of the opening simulation, for the panel that shows it: starts it, keeps the
 * last finished result, and stops it when another run starts or the panel closes (I-21 slices 2
 * to 5).
 *
 * Deck analysis (client). Not responsible for: the games (`lib/playtest/opening-simulation/`) or
 * the words on screen (`OpeningSimulationPanel`). Nothing is stored or sent.
 *
 * @module components/deck/use-opening-simulation
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ComparisonReport,
  ComparisonSetup,
} from "@/lib/playtest/opening-simulation/compare-openings";
import type { OpeningsSetup } from "@/lib/playtest/opening-simulation/play-games";
import type { OpeningReport } from "@/lib/playtest/opening-simulation/play-openings";
import {
  runComparison,
  runOpenings,
} from "@/lib/playtest/opening-simulation/run-openings";

/** The deck alone, by a library, a policy and a seed. */
interface DeckRun extends OpeningsSetup {
  readonly kind: "deck";
}

/** The deck beside one of its saved versions. */
interface ComparisonRun extends ComparisonSetup {
  readonly kind: "comparison";
  readonly versionId: string;
  readonly versionName: string;
}

/** What a run plays. */
export type SimulationRun = DeckRun | ComparisonRun;

/** A finished comparison: its report, and all that gives it again. */
export interface ComparisonResult extends ComparisonRun {
  readonly report: ComparisonReport;
}

/** A finished run: its report, and all that gives it again. */
export type SimulationResult =
  (DeckRun & { readonly report: OpeningReport }) | ComparisonResult;

/** The state of the panel's runs, and how to start one. */
export interface OpeningSimulationRuns {
  readonly isRunning: boolean;
  /** The last finished run; it stays while the next one is under way. Null before the first. */
  readonly result: SimulationResult | null;
  /** Starts a run, in place of the one under way if there is one. */
  readonly start: (run: SimulationRun) => Promise<void>;
}

/** Plays a run to its end; null when it was stopped. */
async function finish(
  run: SimulationRun,
  signal: AbortSignal
): Promise<SimulationResult | null> {
  if (run.kind === "deck") {
    const report = await runOpenings(run, { signal });
    return report && { ...run, report };
  }
  const report = await runComparison(run, { signal });
  return report && { ...run, report };
}

/** Runs the opening simulation for one panel; unmounting it stops the run under way. */
export function useOpeningSimulation(): OpeningSimulationRuns {
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  const start = useCallback(async (run: SimulationRun) => {
    current.current?.abort();
    const stop = new AbortController();
    current.current = stop;
    setIsRunning(true);
    const finished = await finish(run, stop.signal);
    // Null: another run took this one's place, or the panel closed.
    if (finished === null) return;
    setResult(finished);
    setIsRunning(false);
  }, []);

  return { isRunning, result, start };
}
