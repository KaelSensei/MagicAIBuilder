"use client";
/**
 * One group of the deck's table: its heading, on a line of its own that sticks
 * under the column headings, then its cards unless the player folded it.
 *
 * Deck building (ui), loaded with `DeckTableView`. The fold, the name, the count
 * and the drop target are `DeckCardGroup`'s; a table cannot hold that
 * component's boxes, so the group is drawn here as rows.
 *
 * @module deck/DeckTableGroup
 */
import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  headedCards,
  useCategoryDrop,
  useGroupName,
  useShownFold,
} from "@/components/deck/DeckCardGroup";
import { useGroupCount } from "@/components/deck/DeckGroupHeading";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import { cn } from "@/components/ui/utils";
import type { CardGroup } from "@/lib/deck/sort";

interface DeckTableGroupProps {
  readonly deckId: string;
  readonly group: CardGroup;
  /** How many columns the heading runs over. */
  readonly columnCount: number;
  /** The group's rows. */
  readonly children: ReactNode;
}

/** The name, the count and the price, at the side whatever the table's scroll. */
const LINE_CLASS =
  "sticky left-0 flex h-7 w-fit items-center gap-2 px-2 [@media(pointer:coarse)]:h-11";

/** The group's name, its count and its price. */
function HeadingText({ group }: Pick<DeckTableGroupProps, "group">) {
  const nameOf = useGroupName();
  const countOf = useGroupCount();
  const headed = headedCards(group);
  return (
    <>
      <span className="font-medium text-[var(--text-primary)]">
        {nameOf(group)}
      </span>{" "}
      <span className="text-[var(--text-secondary)] tabular-nums">
        {countOf(headed)}
      </span>{" "}
      <GroupPriceSubtotal cards={headed.cards} />
    </>
  );
}

/** A group's rows, under its heading. */
export function DeckTableGroup({
  deckId,
  group,
  columnCount,
  children,
}: DeckTableGroupProps) {
  const { folded, toggle } = useShownFold(deckId, group);
  const { setNodeRef, isOver } = useCategoryDrop(group);
  const Chevron = folded ? ChevronRight : ChevronDown;
  return (
    <tbody
      ref={setNodeRef}
      className={cn(
        isOver && "outline-2 outline-offset-[-2px] outline-[var(--accent)]"
      )}
    >
      <tr>
        <th
          scope="rowgroup"
          colSpan={columnCount}
          className="sticky top-7 z-20 border-b border-[var(--line)] bg-[var(--background)] p-0 text-left font-normal [@media(pointer:coarse)]:top-11"
        >
          {group.allCards ? (
            // The filter holds its groups open: there is nothing to fold.
            <div className={LINE_CLASS}>
              <HeadingText group={group} />
            </div>
          ) : (
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!folded}
              className={cn(
                LINE_CLASS,
                "outline-offset-[-2px] hover:bg-[var(--surface-hover)]"
              )}
            >
              <Chevron
                className="h-3.5 w-3.5 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <HeadingText group={group} />
            </button>
          )}
        </th>
      </tr>
      {!folded && children}
    </tbody>
  );
}
