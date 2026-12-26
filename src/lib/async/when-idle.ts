/**
 * Work the browser does once it has nothing better to do (I-71 slice 7): the
 * code of a part the player has not asked for yet.
 *
 * @module lib/async/when-idle
 */

/**
 * How long the browser may put the work off for want of an idle moment, in
 * ms: a builder busy past that still gets its parts' code before most presses.
 */
const IDLE_DEADLINE_MS = 2000;

/**
 * Where the browser has no idle callback (Safari), how long the work waits, in
 * ms: past the builder's first renders.
 */
const IDLE_FALLBACK_DELAY_MS = 1000;

/** Runs `task` at the browser's next idle moment; returns its cancel. */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(task, {
      timeout: IDLE_DEADLINE_MS,
    });
    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(task, IDLE_FALLBACK_DELAY_MS);
  return () => window.clearTimeout(handle);
}

/**
 * Runs `task` at the first idle moment after the page's own files have loaded
 * (the window's `load` event), so that it takes no bandwidth from them.
 */
export function whenPageIsIdle(task: () => void): void {
  if (document.readyState === "complete") {
    whenIdle(task);
    return;
  }
  window.addEventListener("load", () => whenIdle(task), { once: true });
}
