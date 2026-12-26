"use client";
/**
 * One category of a deck as a reader sees it: lines of text, or whole cards.
 *
 * Deck building (ui), used by `ReadOnlyDeckList`, which chooses the categories
 * and the view. Nothing here edits a deck.
 *
 * @module deck/ReadOnlyCardGroups
 */
import { useTranslations } from "next-intl";
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import type { CommandSlotFlags } from "@/lib/deck/bulk-edit-command-zone";
import {
  builtInCategory,
  type CategoryGroup,
} from "@/lib/deck/category-groups";
import { isGameChangerInFormat } from "@/lib/deck/game-changer-mark";
import { WholeCard } from "./WholeCard";

/** What the list reads from a card row, public or shared. */
export interface ReadOnlyCard extends CommandSlotFlags {
  readonly id: string;
  readonly name: string;
  /** One of the app's category ids, or a name its author typed. */
  readonly category: string;
  readonly quantity: number;
  /** "main", "sideboard" or "maybeboard"; the list shows every zone alike. */
  readonly zone: string;
  /** The cost as Scryfall writes it; empty for a land. */
  readonly manaCost: string;
  /** The stored Scryfall image, empty when the row was saved without one. */
  readonly imageUri: string;
  readonly isGameChanger: boolean;
}

/** What the page's views say of the deck itself. */
export interface ReadOnlyDeck {
  readonly name: string;
  /** The deck's stored format. */
  readonly format: string;
}

/** One category with at least one card; {@link useCategoryName} names it. */
export type CardGroup = CategoryGroup<ReadOnlyCard>;

/**
 * Names a category in the reader's language, with the builder's own words; a
 * name its author typed is shown as typed.
 */
export function useCategoryName(): (id: string) => string {
  const t = useTranslations("builder.categories");
  return (id) => {
    const category = builtInCategory(id);
    return category === undefined ? id : t(category);
  };
}

/** A category's name and its number of cards, on a hairline. */
export function GroupHeading({ group }: { readonly group: CardGroup }) {
  const categoryName = useCategoryName();

  return (
    <h2 className="flex items-baseline justify-between border-b border-[var(--line)] pb-1.5 text-[0.8125rem] font-medium text-[var(--text-primary)]">
      {categoryName(group.id)}
      <span className="font-normal text-[var(--text-secondary)] tabular-nums">
        {group.count}
      </span>
    </h2>
  );
}

interface GroupProps {
  readonly group: CardGroup;
  /** The deck's stored format. */
  readonly format: string;
  readonly onPreview: (card: ReadOnlyCard | null) => void;
}

/**
 * A category as lines of text: copies, name, cost, and the Game Changer mark in
 * a deck whose format has brackets.
 */
export function TextGroup({ group, format, onPreview }: GroupProps) {
  const t = useTranslations("deck");

  return (
    <section className="mb-8 break-inside-avoid-column">
      <GroupHeading group={group} />
      <ul className="pt-1" onMouseLeave={() => onPreview(null)}>
        {group.cards.map((card) => (
          <li
            key={card.id}
            onMouseEnter={() => onPreview(card)}
            className="flex h-7 items-center gap-2 text-[0.8125rem] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {card.quantity > 1 ? (
              <span className="shrink-0 text-[var(--text-secondary)] tabular-nums">
                {card.quantity}
              </span>
            ) : null}
            <span className="truncate text-[var(--text-primary)]">
              {card.name}
            </span>
            {isGameChangerInFormat(card, format) ? (
              <abbr
                title={t("card.gameChanger")}
                className="shrink-0 rounded-[0.1875rem] border border-[var(--border)] px-1 text-[0.6875rem] leading-4 text-[var(--text-secondary)] no-underline"
              >
                GC
              </abbr>
            ) : null}
            <ManaCostDisplay manaCost={card.manaCost} className="ml-auto" />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A category as whole cards; a row saved without an image shows its name. */
export function ImageGroup({ group }: { readonly group: CardGroup }) {
  return (
    <section className="mb-10">
      <GroupHeading group={group} />
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 pt-4">
        {group.cards.map((card) => (
          <li key={card.id} className="relative">
            <WholeCard name={card.name} imageUri={card.imageUri} />
            {card.quantity > 1 ? (
              <p className="pt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                {card.quantity}×
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
