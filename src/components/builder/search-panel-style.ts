/**
 * The builder search panel's inline style: the player's width as the
 * `--search-w` CSS variable, which only the panel's `lg:w-[var(--search-w)]`
 * class reads. Below `lg` the panel takes the full width (I-117
 * requirement 3.1); an inline `width` used to beat `max-lg:w-full`.
 */

import type { MotionStyle } from "framer-motion";

/**
 * Builds the style for a panel `widthPx` pixels wide from `lg` up.
 * `MotionStyle` has no index signature for custom properties, so the variable
 * is assigned rather than written as a literal key.
 */
export function searchPanelStyle(widthPx: number): MotionStyle {
  const style: MotionStyle = {};
  Object.assign(style, { "--search-w": `${widthPx}px` });
  return style;
}
