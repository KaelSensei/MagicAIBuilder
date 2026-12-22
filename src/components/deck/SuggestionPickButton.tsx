"use client";
/**
 * The round button at the end of an AI suggestion or removal row that picks
 * the card for the panel's change preview (Add, Cut).
 *
 * Deck-building context, AI copilot surface. A press picks the card, and a
 * second press puts it back, so the button is a toggle: it keeps one name and
 * says whether it is pressed through `aria-pressed`. A name that flips to
 * "Deselect <card>" while pressed reads as a double negative (WAI-ARIA APG,
 * button pattern, https://www.w3.org/WAI/ARIA/apg/patterns/button/, read
 * 2026-12-05), and the check mark shown once pressed must not become the name.
 * The sideboard's selection boxes follow the same contract (#2048).
 *
 * @module deck/SuggestionPickButton
 */
import type { ReactNode } from "react";

import { cn } from "@/components/ui/utils";

/** A pick button's background and glyph colour, at rest and once its card is picked. */
export interface SuggestionPickColours {
  readonly idle: string;
  readonly picked: string;
}

/** What a pick button shows and does. */
export interface SuggestionPickButtonProps {
  /** Its one name, picked or not, in the player's language: "Add Sol Ring". */
  readonly label: string;
  /** Whether the card is picked for the change preview. */
  readonly picked: boolean;
  /** Its box and shape, apart from the colours. */
  readonly className: string;
  readonly colours: SuggestionPickColours;
  /** The glyph shown while the card is not picked; a check mark replaces it once picked. */
  readonly icon: ReactNode;
  /** Picks the card, or puts it back if it is picked. */
  readonly onToggle: () => void;
}

/**
 * A toggle button that picks an AI suggestion's card for the change preview.
 * The label doubles as its hover tooltip, since it shows only a glyph.
 */
export function SuggestionPickButton({
  label,
  picked,
  className,
  colours,
  icon,
  onToggle,
}: SuggestionPickButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      aria-label={label}
      title={label}
      className={cn(className, picked ? colours.picked : colours.idle)}
    >
      {picked ? (
        <span aria-hidden="true" className="text-xs">
          ✓
        </span>
      ) : (
        icon
      )}
    </button>
  );
}
