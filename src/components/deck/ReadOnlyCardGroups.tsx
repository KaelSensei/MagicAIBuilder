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
import { CATEGORY_LABELS, CATEGORY_ORDER } from "@/lib/deck/categories";
import { WholeCard } from "./WholeCard";

/** What the list reads from a card row, public or shared. */
export interface ReadOnlyCard {
  readonly id: string;
  readonly name: string;
  /** A category id; a row under an id the app does not know is not listed. */
  readonly category: string;
  readonly quantity: number;
  /** The cost as Scryfall writes it; empty for a land. */
  readonly manaCost: string;
  /** The stored Scryfall image, empty when the row was saved without one. */
  readonly imageUri: string;
  readonly isGameChanger: boolean;
}

/** One category with at least one card, in the app's category order. */
export interface CardGroup {
  readonly id: string;
  readonly label: string;
  readonly count: number;
  readonly cards: readonly ReadOnlyCard[];
}

/** The cards by category, in `CATEGORY_ORDER`, each with its copies counted. */
export function groupCards(
  cards: readonly ReadOnlyCard[]
): readonly CardGroup[] {
  const byCategory = new Map<string, ReadOnlyCard[]>();
  for (const card of cards) {
    const group = byCategory.get(card.category);
    if (group) group.push(card);
    else byCategory.set(card.category, [card]);
  }

  return CATEGORY_ORDER.flatMap((id) => {
    const group = byCategory.get(id);
    if (!group) return [];
    return [
      {
        id,
        label: CATEGORY_LABELS[id],
        count: group.reduce((sum, card) => sum + card.quantity, 0),
        cards: group,
      },
    ];
  });
}

/** A category's name and its number of cards, on a hairline. */
function GroupHeading({ group }: { readonly group: CardGroup }) {
  return (
    <h2 className="flex items-baseline justify-between border-b border-[var(--line)] pb-1.5 text-[0.8125rem] font-medium text-[var(--text-primary)]">
      {group.label}
      <span className="font-normal text-[var(--text-secondary)] tabular-nums">
        {group.count}
      </span>
    </h2>
  );
}

interface GroupProps {
  readonly group: CardGroup;
  readonly onPreview: (card: ReadOnlyCard | null) => void;
}

/** A category as lines of text: copies, name, Game Changer mark, cost. */
export function TextGroup({ group, onPreview }: GroupProps) {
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
            {card.isGameChanger ? (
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
