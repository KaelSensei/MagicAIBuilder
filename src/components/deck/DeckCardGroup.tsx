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
import { TOP_MANA_VALUE_GROUP, type CardGroup } from "@/lib/deck/sort";
import type { CardCategory } from "@/lib/deck/types";

interface DeckCardGroupProps {
  readonly deckId: string;
  readonly group: CardGroup;
  /** The group's rows or tiles, laid out by the caller. */
  readonly children: ReactNode;
}

/**
 * The group's fold on screen. While the in-deck filter is on the group is open,
 * so that no match is hidden, and the stored fold is left as it was.
 */
export function useShownFold(deckId: string, group: CardGroup) {
  const { folded, toggle } = useGroupFold(deckId, group.key);
  return { folded: folded && group.allCards === undefined, toggle };
}

/** What the heading counts: the whole group, and the matches while the filter is on. */
export function headedCards({ cards, allCards }: CardGroup) {
  return allCards ? { cards: allCards, matches: cards } : { cards };
}

/** The mana colour each colour group stands for, by the group's key. */
const COLOR_OF_GROUP: ReadonlyMap<string, "W" | "U" | "B" | "R" | "G" | "C"> =
  new Map([
    ["White", "W"],
    ["Blue", "U"],
    ["Black", "B"],
    ["Red", "R"],
    ["Green", "G"],
    ["Colorless", "C"],
  ]);

/**
 * Names groups in the reader's language: a category, every card, a colour,
 * several colours, or a mana value.
 */
export function useGroupName(): (group: CardGroup) => string {
  const t = useTranslations("builder");
  return (group) => {
    const { key } = group;
    const category = categoryOfGroup(group);
    if (category) return t(`categories.${category}`);
    if (key === "all") return t("groups.allCards");
    if (key === "Multicolor") return t("groups.multicolor");
    const color = COLOR_OF_GROUP.get(key);
    if (color) return t(`manaColors.${color}`);
    const isTop = key === String(TOP_MANA_VALUE_GROUP);
    return t("groups.manaValue", { value: isTop ? `${key}+` : key });
  };
}

/**
 * The category a group stands for, or undefined under the other groupings.
 * The "By Type" grouping keys each group by the category its cards share.
 */
export function categoryOfGroup(group: CardGroup): CardCategory | undefined {
  const category = group.cards[0]?.category;
  return category === group.key ? category : undefined;
}

/**
 * Makes a group a drop target: a card dropped on it takes the category it
 * stands for. A group that stands for none takes nothing.
 */
export function useCategoryDrop(group: CardGroup) {
  const nameOf = useGroupName();
  const category = categoryOfGroup(group);
  return useDroppable({
    id: `deck-category-${category ?? group.key}`,
    data: { category, place: nameOf(group) },
    disabled: category === undefined,
  });
}

function CategoryGroup({ deckId, group, children }: DeckCardGroupProps) {
  const nameOf = useGroupName();
  const { folded, toggle } = useShownFold(deckId, group);
  const { setNodeRef, isOver } = useCategoryDrop(group);

  return (
    <div ref={setNodeRef} className="mb-2">
      <DeckGroupHeading
        label={nameOf(group)}
        {...headedCards(group)}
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
  const { folded, toggle } = useShownFold(deckId, group);
  const nameOf = useGroupName();
  return (
    <div className="mb-2">
      <DeckGroupHeading
        label={nameOf(group)}
        {...headedCards(group)}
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
  return categoryOfGroup(props.group) === undefined ? (
    <PlainGroup {...props} />
  ) : (
    <CategoryGroup {...props} />
  );
}
