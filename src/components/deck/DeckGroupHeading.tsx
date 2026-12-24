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
 * While the in-deck filter is on, a group is always open: the heading is then a
 * plain line, and its count says how many of its cards match (I-37 slice 6).
 *
 * @module deck/DeckGroupHeading
 */
import { ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import { cn } from "@/components/ui/utils";
import { copiesOf } from "@/lib/deck/counted-copies";
import type { CardGroup } from "@/lib/deck/sort";
import type { DeckCard } from "@/lib/deck/types";

interface DeckGroupHeadingProps {
  readonly label: string;
  /** The group's rows, folded or not: the count and the subtotal read them all. */
  readonly cards: readonly DeckCard[];
  /** The rows the in-deck filter keeps, while it is on. */
  readonly matches?: readonly DeckCard[];
  readonly folded: boolean;
  readonly onToggle: () => void;
  /** Whether a dragged card is over the group; a folded one has only its heading to say so. */
  readonly isDropTarget?: boolean;
}

/** What the heading counts: the whole group, and the matches while the filter is on. */
export function headedCards({ cards, allCards }: CardGroup) {
  return allCards ? { cards: allCards, matches: cards } : { cards };
}

/**
 * Says how many cards a group has or, under the in-deck filter, how many of them
 * match: "12", "3 of 12".
 */
export function useGroupCount(): (
  group: Pick<DeckGroupHeadingProps, "cards" | "matches">
) => string {
  const t = useTranslations("builder.groups");
  return ({ cards, matches }) => {
    const total = copiesOf(cards);
    return matches
      ? t("matching", { shown: copiesOf(matches), total })
      : String(total);
  };
}

/** The group's label, its count and its price. */
function HeadingText({
  label,
  cards,
  matches,
}: Pick<DeckGroupHeadingProps, "label" | "cards" | "matches">) {
  const countOf = useGroupCount();
  return (
    <>
      <span className="text-xs font-medium text-[var(--text-secondary)] in-data-stacks:col-span-2 in-data-stacks:col-start-2 in-data-stacks:truncate in-data-stacks:text-left">
        {label}
      </span>
      <span className="ml-auto text-xs text-[var(--text-secondary)] in-data-stacks:col-span-2">
        {countOf({ cards, matches })}
      </span>
      <GroupPriceSubtotal cards={cards} />
    </>
  );
}

/** One line; in a column of the Stacks view, the figures go under the label. */
const LINE_CLASS =
  "flex w-full items-center gap-2 rounded px-2 py-1 [@media(pointer:coarse)]:min-h-11 in-data-stacks:grid in-data-stacks:grid-cols-[auto_1fr_auto] in-data-stacks:gap-y-0";
const DROP_TARGET_CLASS =
  "bg-[var(--accent)]/10 ring-2 ring-inset ring-[var(--accent)]";

/**
 * The button that folds or opens a group, stuck in view above its cards; a
 * plain line under the in-deck filter.
 *
 * @returns the heading, whose `aria-expanded` tells a screen reader its state
 */
export function DeckGroupHeading({
  label,
  cards,
  matches,
  folded,
  onToggle,
  isDropTarget = false,
}: DeckGroupHeadingProps) {
  const text = <HeadingText label={label} cards={cards} matches={matches} />;
  const Chevron = folded ? ChevronRight : ChevronDown;
  return (
    <div className="sticky -top-3 z-20 bg-[var(--background)] md:-top-4">
      {matches ? (
        <div className={cn(LINE_CLASS, isDropTarget && DROP_TARGET_CLASS)}>
          {text}
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!folded}
          className={cn(
            LINE_CLASS,
            "transition-colors hover:bg-[var(--surface-hover)]",
            isDropTarget && DROP_TARGET_CLASS
          )}
        >
          <Chevron
            className="h-3.5 w-3.5 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          {text}
        </button>
      )}
    </div>
  );
}
