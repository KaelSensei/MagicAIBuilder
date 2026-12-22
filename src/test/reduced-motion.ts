/**
 * Test helper: a player whose device asks for less motion.
 *
 * jsdom answers no media query about motion. A test that calls
 * `preferReducedMotion()` gets a browser that says yes to
 * `prefers-reduced-motion` and no to every other query, until the test ends.
 *
 * framer-motion reads the preference once, when the first `motion` element of
 * the test file mounts, so call this before anything animated renders.
 *
 * @module test/reduced-motion
 */
import { onTestFinished, vi } from "vitest";

/** The browser's answer to `query` on a device that asks for less motion. */
function answerTo(query: string): MediaQueryList {
  return {
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  };
}

/** Asks for less motion until the running test ends. */
export function preferReducedMotion(): void {
  vi.stubGlobal("matchMedia", answerTo);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
}
