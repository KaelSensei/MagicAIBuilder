"use client";
/**
 * One run at a time of the opening simulation, for the panel that shows it: starts it, keeps the
 * last finished result, and stops it when another run starts or the panel closes (I-21 slices 2
 * and 3).
 *
 * Deck analysis (client). Not responsible for: the games (`lib/playtest/opening-simulation/`) or
 * the words on screen (`OpeningSimulationPanel`). Nothing is stored or sent.
 *
 * @module components/deck/use-opening-simulation
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { OpeningReport } from "@/lib/playtest/opening-simulation/play-openings";
import { runOpenings } from "@/lib/playtest/opening-simulation/run-openings";
import type { SimulatedLibrary } from "@/lib/playtest/opening-simulation/simulated-library";

/** A finished run: its report, and the seed and library that give it again. */
export interface SimulationResult {
  readonly report: OpeningReport;
  readonly seed: number;
  readonly library: SimulatedLibrary;
}

/** The state of the panel's runs, and how to start one. */
export interface OpeningSimulationRuns {
  readonly isRunning: boolean;
  /** The last finished run; it stays while the next one is under way. Null before the first. */
  readonly result: SimulationResult | null;
  /** Starts a run, in place of the one under way if there is one. */
  readonly run: (library: SimulatedLibrary, seed: number) => Promise<void>;
}

/** Runs the opening simulation for one panel; unmounting it stops the run under way. */
export function useOpeningSimulation(): OpeningSimulationRuns {
  const [isRunning, setIsRunning] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  const run = useCallback(async (library: SimulatedLibrary, seed: number) => {
    current.current?.abort();
    const stop = new AbortController();
    current.current = stop;
    setIsRunning(true);
    const report = await runOpenings({ library, seed, signal: stop.signal });
    // Null: another run took this one's place, or the panel closed.
    if (report === null) return;
    setResult({ report, seed, library });
    setIsRunning(false);
  }, []);

  return { isRunning, result, run };
}
