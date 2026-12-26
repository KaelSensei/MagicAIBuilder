/**
 * The smallest hit area a control may have.
 *
 * WCAG 2.2 Success Criterion 2.5.8 Target Size (Minimum), level AA, sets a
 * floor of 24 by 24 CSS px (https://www.w3.org/TR/WCAG22/#target-size-minimum,
 * checked 2026-12-21). I-117 requirement 6.1 adopts it, and asks for 44 px on
 * a touch screen.
 */

/**
 * Tailwind class that makes a control at least 44 px wide on a touch screen, for one whose label
 * is an icon or a few characters. It replaces the automatic minimum width, so a control with a
 * longer label in a flex row must not take it: it could then shrink below its own text.
 */
export const TOUCH_MIN_WIDTH = "[@media(pointer:coarse)]:min-w-11";

/** Tailwind class that makes a control at least 44 px high on a touch screen (I-117 requirement 6.1). */
export const TOUCH_MIN_HEIGHT = "[@media(pointer:coarse)]:min-h-11";

/**
 * Tailwind classes for a group of buttons, such as a segmented control or a
 * quantity's minus and plus: each button inside is at least 44 px both ways on
 * a touch screen.
 */
export const TOUCH_BUTTONS_INSIDE =
  "[@media(pointer:coarse)]:[&_button]:min-h-11 [@media(pointer:coarse)]:[&_button]:min-w-11";

/**
 * Tailwind classes for the link around the 24 px brand mark: 44 px both ways on
 * a touch screen. The margin takes back what the padding adds, so the mark does
 * not move and its neighbours keep their place.
 */
export const TOUCH_BRAND_LINK =
  "[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2.5 [@media(pointer:coarse)]:-mx-2.5";

/** Tailwind classes that give an icon button at least a 24 × 24 px target, its icon centred. */
export const MIN_TARGET_SIZE =
  "inline-flex min-h-6 min-w-6 items-center justify-center";
