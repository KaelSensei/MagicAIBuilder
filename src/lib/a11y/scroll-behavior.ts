/**
 * How a script may scroll the page: a slide, or a jump for a player whose
 * device asks for less motion (I-24 bundle 6, WCAG 2.3.3).
 *
 * The rule of `globals.css` cannot reach these: a scroll that names
 * `behavior: "smooth"` ignores the stylesheet.
 *
 * Browser-only: reads `window.matchMedia`.
 *
 * @module lib/a11y/scroll-behavior
 */

/** The media query a device that asks for less motion matches. */
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * The `behavior` to hand to `scrollIntoView` and `scrollTo`, read at each call
 * so a change of the device's setting counts at once.
 *
 * @returns `"auto"`, a jump, when the device asks for less motion; `"smooth"`
 *   otherwise, and where the browser cannot answer a media query
 */
export function comfortableScrollBehavior(): ScrollBehavior {
  const asksForLessMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches;
  return asksForLessMotion ? "auto" : "smooth";
}
