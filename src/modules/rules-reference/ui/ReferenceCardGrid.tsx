"use client";
/**
 * The card grid of the Game Changers and banlist page: one `CardTile` per card
 * of the current page, or the "no cards" message when the page is empty.
 *
 * Rules reference context, `ui/`. Presentational: the page decides which cards
 * are on the page and what the zoom does.
 *
 * @module rules-reference/ui/ReferenceCardGrid
 */
import { useTranslations } from "next-intl";
import { CardTile } from "@/modules/rules-reference/ui/CardTile";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The cards of one page and the zoom callback. */
export interface ReferenceCardGridProps {
  /** The cards of the current page, in page order. */
  readonly cards: readonly ScryfallCard[];
  /** Called with the tile's card when the visitor clicks it. */
  readonly onClickZoom: (card: ScryfallCard) => void;
  /** How many of the first tiles are on screen as the page opens; none by default. */
  readonly loadFirst?: number;
}

/** The grid, or the empty message when `cards` is empty. */
export function ReferenceCardGrid({
  cards,
  onClickZoom,
  loadFirst = 0,
}: ReferenceCardGridProps) {
  const t = useTranslations("rules");

  if (cards.length === 0) {
    return (
      <p className="text-sm text-[var(--text-secondary)] py-8">
        {t("noCards")}
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 lg:grid-cols-4">
      {cards.map((card, index) => (
        <CardTile
          key={card.id}
          card={card}
          onClickZoom={onClickZoom}
          loadsFirst={index < loadFirst}
        />
      ))}
    </div>
  );
}
