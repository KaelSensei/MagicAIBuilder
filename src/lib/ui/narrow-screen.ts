"use client";
/**
 * How wide the screen is, for what CSS alone cannot decide: under 768 px,
 * Tailwind's `md`, a deck's stacks give way to its list (I-37 requirement 2.7);
 * from 1024 px up, Tailwind's `lg`, the builder has room for the card panel
 * (I-37 requirement 6.1).
 *
 * Browser-only: reads `window.matchMedia`; where it does not exist (jsdom), the
 * screen counts as wide.
 *
 * @module ui/narrow-screen
 */
import { useSyncExternalStore } from "react";

/** Whether the screen is under a width: now, and each time it changes. */
function screenUnder(width: number) {
  /** The browser's live answer, or undefined where it has none to give. */
  const query = () => globalThis.matchMedia?.(`(max-width: ${width - 0.02}px)`);
  return {
    isUnder: () => query()?.matches ?? false,
    /** Calls `onChange` when the answer changes; returns the unsubscribe. */
    subscribe: (onChange: () => void) => {
      const asked = query();
      asked?.addEventListener("change", onChange);
      return () => asked?.removeEventListener("change", onChange);
    },
  };
}

const PHONE = screenUnder(768);
const TABLET = screenUnder(1024);

/** The server renders for a wide screen. */
const wideOnTheServer = () => false;

/** Whether the screen is narrow now. */
export const isNarrowScreen: () => boolean = PHONE.isUnder;

/** Whether the screen is narrow, as it changes; the server renders for a wide one. */
export function useIsNarrowScreen(): boolean {
  return useSyncExternalStore(PHONE.subscribe, PHONE.isUnder, wideOnTheServer);
}

/** Whether the screen is 1024 px wide or more now. */
export function isDesktopScreen(): boolean {
  return !TABLET.isUnder();
}

/** Whether the screen is 1024 px wide or more, as it changes; the server renders for one that is. */
export function useIsDesktopScreen(): boolean {
  return !useSyncExternalStore(
    TABLET.subscribe,
    TABLET.isUnder,
    wideOnTheServer
  );
}
