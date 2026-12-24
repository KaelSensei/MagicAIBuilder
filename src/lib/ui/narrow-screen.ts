"use client";
/**
 * Whether the screen is narrower than 768 px, Tailwind's `md`, below which a
 * deck's stacks give way to its list (I-37 requirement 2.7).
 *
 * Browser-only: reads `window.matchMedia`; where it does not exist (jsdom), the
 * screen counts as wide.
 *
 * @module ui/narrow-screen
 */
import { useSyncExternalStore } from "react";

/** The browser's live answer, or undefined where it has none to give. */
function narrowScreenQuery(): MediaQueryList | undefined {
  return globalThis.matchMedia?.("(max-width: 767.98px)");
}

/** Whether the screen is narrow now. */
export function isNarrowScreen(): boolean {
  return narrowScreenQuery()?.matches ?? false;
}

/** Calls `onChange` when the screen becomes narrow or wide; returns the unsubscribe. */
function subscribeToNarrowScreen(onChange: () => void): () => void {
  const query = narrowScreenQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

/** Whether the screen is narrow, as it changes; the server renders for a wide one. */
export function useIsNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribeToNarrowScreen,
    isNarrowScreen,
    () => false
  );
}
