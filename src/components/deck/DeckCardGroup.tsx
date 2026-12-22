"use client";
/**
 * One group of the main deck, in the list or in the grid: its heading, then its
 * cards unless the player folded it (I-37 requirements 2.3 and 3.1).
 *
 * A group of the "By Type" grouping stands for a deck category, so it is also a
 * drop target: a card dropped on it takes that category. The whole group is the
 * target, heading included, so a folded group still takes a card. The other
 * groupings describe the card itself (its mana value, its colours), which a drop
 * cannot change.
 *
 * @module deck/DeckCardGroup
 */
import { useDroppable } from "@dnd-kit/core";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { DeckGroupHeading } from "@/components/deck/DeckGroupHeading";
import { cn } from "@/components/ui/utils";
import { useGroupFold } from "@/hooks/useGroupFold";
import type { CardGroup } from "@/lib/deck/sort";
import type { CardCategory } from "@/lib/deck/types";

interface DeckCardGroupProps {
  readonly deckId: string;
  readonly group: CardGroup;
  /** The group's rows or tiles, laid out by the caller. */
  readonly children: ReactNode;
}

interface CategoryGroupProps extends DeckCardGroupProps {
  readonly category: CardCategory;
}

/**
 * The category a group stands for, or undefined under the other groupings.
 * The "By Type" grouping keys each group by the category its cards share.
 */
export function categoryOfGroup(group: CardGroup): CardCategory | undefined {
  const category = group.cards[0]?.category;
  return category === group.key ? category : undefined;
}

function CategoryGroup({
  deckId,
  group,
  category,
  children,
}: CategoryGroupProps) {
  const t = useTranslations("builder");
  const { folded, toggle } = useGroupFold(deckId, group.key);
  const { setNodeRef, isOver } = useDroppable({
    id: `deck-category-${category}`,
    data: { category },
  });

  return (
    <div ref={setNodeRef} className="mb-2">
      <DeckGroupHeading
        label={t(`categories.${category}`)}
        cards={group.cards}
        folded={folded}
        onToggle={toggle}
        isDropTarget={isOver}
      />
      {!folded && (
        <div
          className={cn(
            "rounded outline outline-2 outline-offset-[-2px] transition-colors",
            isOver
              ? "bg-[var(--accent)]/10 outline-[var(--accent)]"
              : "outline-transparent"
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function PlainGroup({ deckId, group, children }: DeckCardGroupProps) {
  const { folded, toggle } = useGroupFold(deckId, group.key);
  return (
    <div className="mb-2">
      <DeckGroupHeading
        label={group.label}
        cards={group.cards}
        folded={folded}
        onToggle={toggle}
      />
      {!folded && children}
    </div>
  );
}

/**
 * A group's heading and, while it is open, its cards.
 *
 * @param props.deckId - the deck, whose folds this browser remembers apart
 * @param props.group - the group, as `groupCards` returns it
 * @param props.children - the group's rows or tiles
 */
export function DeckCardGroup(props: DeckCardGroupProps) {
  const category = categoryOfGroup(props.group);
  return category === undefined ? (
    <PlainGroup {...props} />
  ) : (
    <CategoryGroup {...props} category={category} />
  );
}
