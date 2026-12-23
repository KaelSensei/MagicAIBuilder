/**
 * Whether the screen is narrower than 768 px, Tailwind's `md`, below which the
 * deck's stacks give way to its list (I-37 requirement 2.7).
 *
 * Browser-only: reads `window.matchMedia`; where it does not exist (jsdom), the
 * screen counts as wide. The two functions fit React's `useSyncExternalStore`.
 *
 * @module ui/narrow-screen
 */

/** The browser's live answer, or undefined where it has none to give. */
function narrowScreenQuery(): MediaQueryList | undefined {
  return globalThis.matchMedia?.("(max-width: 767.98px)");
}

/** Whether the screen is narrow now. */
export function isNarrowScreen(): boolean {
  return narrowScreenQuery()?.matches ?? false;
}

/** Calls `onChange` when the screen becomes narrow or wide; returns the unsubscribe. */
export function subscribeToNarrowScreen(onChange: () => void): () => void {
  const query = narrowScreenQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}
