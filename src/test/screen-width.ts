/**
 * Test helper: a screen of a given width, for code that asks the browser how
 * wide it is.
 *
 * jsdom has no `matchMedia`. After `setScreenWidth(390)`, `(max-width: …px)`
 * queries are answered for that width and every other query says no, until the
 * test ends. A second call in the same test resizes the screen: who listens to
 * a query hears about it, as when a phone is turned.
 *
 * @module test/screen-width
 */
import { onTestFinished, vi } from "vitest";

const MAX_WIDTH = /\(max-width: ([\d.]+)px\)/;

const listeners = new Set<() => void>();
let screenWidth: number | null = null;

function matches(query: string): boolean {
  const limit = MAX_WIDTH.exec(query)?.[1];
  return (
    limit !== undefined && screenWidth !== null && screenWidth <= Number(limit)
  );
}

function answerTo(query: string) {
  return {
    get matches() {
      return matches(query);
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      listeners.delete(listener),
  };
}

/**
 * Makes the screen `width` CSS px wide until the running test ends. Wrap a call
 * made after a render in `act`.
 */
export function setScreenWidth(width: number): void {
  if (screenWidth === null) {
    vi.stubGlobal("matchMedia", answerTo);
    onTestFinished(() => {
      screenWidth = null;
      listeners.clear();
      vi.unstubAllGlobals();
    });
  }
  screenWidth = width;
  for (const listener of [...listeners]) listener();
}
