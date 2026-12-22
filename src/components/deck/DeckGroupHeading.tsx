"use client";
/**
 * The heading of one group of the deck list: its label, its number of cards
 * counted by quantity, its price subtotal, and the chevron that says whether
 * the group is open.
 *
 * It sticks to the top of the editor's scroll area while the group's cards
 * scroll (I-37 requirement 3.2). A scroll container's padding pushes the point
 * where a child sticks down by as much, so the negative `top` cancels the
 * `p-3 md:p-4` of that area in `DeckEditor`: without it, cards would show in
 * the strip above the heading.
 *
 * @module deck/DeckGroupHeading
 */
import { ChevronDown, ChevronRight } from "lucide-react";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";

interface DeckGroupHeadingProps {
  readonly label: string;
  /** The group's rows, folded or not: the count and the subtotal read them all. */
  readonly cards: readonly DeckCard[];
  readonly folded: boolean;
  readonly onToggle: () => void;
  /** Whether a dragged card is over the group; a folded one has only its heading to say so. */
  readonly isDropTarget?: boolean;
}

/**
 * The button that folds or opens a group, stuck in view above its cards.
 *
 * @returns the heading, whose `aria-expanded` tells a screen reader its state
 */
export function DeckGroupHeading({
  label,
  cards,
  folded,
  onToggle,
  isDropTarget = false,
}: DeckGroupHeadingProps) {
  const Chevron = folded ? ChevronRight : ChevronDown;
  return (
    <div className="sticky -top-3 z-20 bg-[var(--background)] md:-top-4">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!folded}
        className={cn(
          "flex w-full items-center gap-2 rounded px-2 py-1 transition-colors hover:bg-[var(--surface-hover)] [@media(pointer:coarse)]:min-h-11",
          isDropTarget &&
            "bg-[var(--accent)]/10 ring-2 ring-inset ring-[var(--accent)]"
        )}
      >
        <Chevron
          className="h-3.5 w-3.5 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
        <span className="text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </span>
        <span className="ml-auto text-xs text-[var(--text-secondary)]">
          {cards.reduce((sum, card) => sum + card.quantity, 0)}
        </span>
        <GroupPriceSubtotal cards={cards} />
      </button>
    </div>
  );
}
