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
import { whenIdle } from "@/lib/async/when-idle";

const IDLE: OnDemandState<never> = { status: "idle" };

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
