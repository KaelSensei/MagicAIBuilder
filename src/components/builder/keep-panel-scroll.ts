/**
 * Keeps the builder's panels where they were scrolled when the window changes
 * size and hides one of them (I-117 requirement 3.4): WebKit, the engine of
 * every browser on an iPad, scrolls an element hidden with `display: none` back
 * to its top; Chromium does not (both checked by
 * `e2e/phone/builder-tablet.authed.spec.ts`, 2026-12-25).
 *
 * The place kept is a share of the list, not a number of pixels: the deck's rows
 * are taller on a touch tablet than on a wider screen, and the same number of
 * pixels would show other cards.
 *
 * @module components/builder/keep-panel-scroll
 */

/** Tailwind's `md` and `lg`, in px: the widths at which a panel comes or goes. */
const BREAKPOINTS = [768, 1024];

/** Which breakpoints the window is under. Read from the layout: WebKit's media queries answer late. */
function breakpointsNow(): string {
  const { clientWidth } = document.documentElement;
  return BREAKPOINTS.map((breakpoint) => clientWidth < breakpoint).join();
}

/** Whether the element is laid out: a hidden one has no height. */
function isOnScreen(element: Element): boolean {
  return element.clientHeight > 0;
}

/** How far a list can scroll, in pixels. */
function scrollRange(list: Element): number {
  return list.scrollHeight - list.clientHeight;
}

/**
 * The `ref` of the element that holds the panels: notes how far each list in it
 * is scrolled, and puts them back each time the window crosses a breakpoint.
 *
 * @param panels - the element, or null once it is gone
 * @returns the function that stops, which React calls when the element leaves
 */
export function keepPanelScroll(
  panels: HTMLElement | null
): (() => void) | undefined {
  if (!panels) return undefined;
  /** How far down each list is, from 0, its top, to 1, its end. */
  const places = new Map<Element, number>();
  let settled = breakpointsNow();
  const note = ({ target }: Event) => {
    // A list that is hidden, or that a resize just laid out again, was scrolled
    // by the browser, not by the player. A frame sends its scroll events before
    // its media query changes, so that event comes just before `putBack`.
    if (breakpointsNow() !== settled) return;
    if (target instanceof Element && isOnScreen(target)) {
      places.set(target, target.scrollTop / Math.max(scrollRange(target), 1));
    }
  };
  const putBack = () => {
    settled = breakpointsNow();
    for (const [list, place] of places) {
      if (!list.isConnected) places.delete(list);
      else if (isOnScreen(list)) {
        list.scrollTop = place * scrollRange(list);
      }
    }
  };

  // A scroll event does not bubble: it is caught on its way down.
  panels.addEventListener("scroll", note, { capture: true, passive: true });
  const queries = BREAKPOINTS.flatMap(
    (breakpoint) =>
      globalThis.matchMedia?.(`(max-width: ${breakpoint - 0.02}px)`) ?? []
  );
  for (const query of queries) query.addEventListener("change", putBack);
  return () => {
    panels.removeEventListener("scroll", note, { capture: true });
    for (const query of queries) query.removeEventListener("change", putBack);
  };
}
