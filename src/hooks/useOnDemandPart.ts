"use client";
/**
 * React's view of an on-demand part's code (`lib/async/on-demand-part`, I-71
 * slice 7): its state, a load started while the part is wanted, and a warm-up
 * once the page is idle, so that a press usually finds the code already there.
 *
 * @module hooks/useOnDemandPart
 */
import { useEffect, useSyncExternalStore } from "react";
import type { OnDemandPart, OnDemandState } from "@/lib/async/on-demand-part";

const IDLE: OnDemandState<never> = { status: "idle" };

/**
 * How long the browser may put the warm-up off for want of an idle moment, in
 * ms: a builder busy past that still gets its parts' code before most presses.
 */
const WARM_UP_DEADLINE_MS = 2000;

/**
 * Where the browser has no idle callback (Safari), how long the warm-up waits
 * after the part mounts, in ms: past the builder's first renders.
 */
const WARM_UP_FALLBACK_DELAY_MS = 1000;

/** The server renders no on-demand code, so hydration starts from idle. */
function idleOnTheServer(): OnDemandState<never> {
  return IDLE;
}

/**
 * The state of `part`'s code, and its load while `wanted` (a dialog open, a
 * section shown). A part that becomes wanted again after a failed load is
 * loaded again.
 *
 * @param part - the part's code, created once at module level
 * @param wanted - whether the part is to be shown now
 * @returns the state of its code; re-renders when it changes
 */
export function useOnDemandPart<T>(
  part: OnDemandPart<T>,
  wanted: boolean
): OnDemandState<T> {
  const state = useSyncExternalStore(
    part.subscribe,
    part.state,
    idleOnTheServer
  );
  useEffect(() => {
    if (wanted) void part.load();
  }, [part, wanted]);
  return state;
}

/**
 * Loads `part`'s code once the page that mounts it is idle, before the player
 * asks for the part. Only an idle part is warmed: a load on its way is left to
 * finish, and a failed one is tried again when the part is wanted.
 *
 * @param part - the part's code, created once at module level
 */
export function useWarmUpWhenIdle(part: OnDemandPart<unknown>): void {
  useEffect(
    () =>
      whenIdle(() => {
        if (part.state().status === "idle") void part.load();
      }),
    [part]
  );
}

/** Runs `task` at the browser's next idle moment; returns its cancel. */
function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task, {
      timeout: WARM_UP_DEADLINE_MS,
    });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, WARM_UP_FALLBACK_DELAY_MS);
  return () => window.clearTimeout(handle);
}
