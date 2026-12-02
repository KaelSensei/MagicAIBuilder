"use client";
/**
 * Timeouts that end with the component that set them.
 *
 * A bare `setTimeout` keeps running after its component unmounts. Its
 * callback then sets state on a component the player has left, and under
 * Vitest it can fire after the test environment is torn down: React reads
 * `window` to schedule the update, and the run fails with "window is not
 * defined" although every test passed.
 *
 * @module hooks/useTimeouts
 */
import { useCallback, useEffect, useRef } from "react";

/** Runs `callback` once after `delayMs`, unless the component unmounts first. */
export type ScheduleTimeout = (callback: () => void, delayMs: number) => void;

/**
 * Gives a component `setTimeout` without the leak: every timeout still
 * pending when the component unmounts is cleared.
 *
 * Each call starts its own timeout, as `setTimeout` does. While the component
 * stays mounted, nothing replaces or cancels an earlier one.
 *
 * @returns a function, stable across renders, that schedules one timeout
 */
export function useTimeouts(): ScheduleTimeout {
  const pending = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const timers = pending.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
    };
  }, []);

  return useCallback((callback, delayMs) => {
    const timer = setTimeout(() => {
      pending.current.delete(timer);
      callback();
    }, delayMs);
    pending.current.add(timer);
  }, []);
}
