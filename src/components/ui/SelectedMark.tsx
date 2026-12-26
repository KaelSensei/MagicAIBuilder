/**
 * The check drawn on the corner of a chosen picture toggle, so that no player
 * has to read the choice from a border's colour, a size or an opacity
 * (WCAG 2.2 SC 1.4.1, I-49 requirement 2.6).
 *
 * Shared kernel (ui), for a round toggle whose only content is a picture, such
 * as a mana symbol: the check sits outside the picture and hides none of it. A
 * toggle that shows words puts a `Check` icon before them instead. Not
 * responsible for: telling a screen reader the state, which is the toggle's
 * `aria-pressed`.
 *
 * @module ui/SelectedMark
 */
import { Check } from "lucide-react";

/**
 * The mark alone, hidden from a screen reader. Render it only while the toggle
 * is chosen, inside a `relative` button.
 */
export function SelectedMark() {
  return (
    <span className="absolute -bottom-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
      <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
    </span>
  );
}
