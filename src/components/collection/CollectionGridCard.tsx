"use client";
/**
 * One owned row of the collection page's grid: the card's image, its copies
 * and its controls.
 *
 * Collection context, page UI.
 *
 * @module components/collection/CollectionGridCard
 */
import { memo, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Image as ImageIcon } from "lucide-react";
import { CardImage } from "@/components/card/CardImage";
import { CollectionQuantityControl } from "./CollectionQuantityControl";
import { PrintingDeckUsage } from "./PrintingDeckUsage";
import type { CollectionRowProps } from "./collection-row-props";
import { useRowPrices } from "./useRowPrices";

/** The figure the grid is ordered by, under the card's name. */
const FIGURE_CLASS = "text-xs text-[var(--text-secondary)] tabular-nums";

/**
 * One owned row in the grid; its controls show on hover and on keyboard focus.
 * Ordered by value or by price, it says that figure under its name. Not drawn
 * again while its row is the same.
 */
export const CollectionGridCard = memo(function CollectionGridCard({
  card,
  orderedBy,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
}: CollectionRowProps) {
  const t = useTranslations("collection");
  const { allCopies, oneCopy } = useRowPrices(card);
  return (
    <div>
      <div className="relative group/card">
        {card.imageUri ? (
          <CardImage
            imageUri={card.imageUri}
            name={card.name}
            className="w-full"
          />
        ) : (
          <div className="flex aspect-[488/680] items-center justify-center rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)]">
            <p className="max-w-full px-1 text-center text-xs break-words text-[var(--text-secondary)]">
              {card.name}
            </p>
          </div>
        )}
        {/* Quantity badge */}
        <div className="absolute top-1 right-1 flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-control)] bg-[var(--accent)] px-1 text-xs font-bold text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)]">
          {card.quantity}
        </div>
        {/* Foil badge */}
        {card.foil && (
          <div className="absolute top-1 left-1 rounded-[var(--radius-control)] bg-[var(--accent)] px-1.5 text-[0.6875rem] text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)]">
            {t("foilBadge")}
          </div>
        )}
        <GridCardControls
          card={card}
          onRemove={onRemove}
          onQuantityChange={onQuantityChange}
          onOpenPrintings={onOpenPrintings}
        />
      </div>
      <p className="mt-2 truncate text-xs font-medium text-[var(--text-primary)]">
        {card.name}
      </p>
      {orderedBy === "value" && <p className={FIGURE_CLASS}>{allCopies}</p>}
      {orderedBy === "price" && (
        <p className={FIGURE_CLASS}>{oneCopy ?? "—"}</p>
      )}
    </div>
  );
});

/** The card's controls, laid over its image on hover and on keyboard focus. */
function GridCardControls({
  card,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
}: Omit<CollectionRowProps, "orderedBy">) {
  const t = useTranslations("collection");
  const handleQuantityChange = useCallback(
    (quantity: number) => onQuantityChange(card, quantity),
    [card, onQuantityChange]
  );
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[var(--lumen-radius-lg)] bg-black/60 p-2 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100">
      <p className="max-w-full text-center text-xs leading-tight font-medium break-words text-white">
        {card.name}
      </p>
      <button
        type="button"
        onClick={() => {
          onOpenPrintings(card);
        }}
        className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-white"
        title={t("actions.changeArt")}
      >
        <ImageIcon className="w-3.5 h-3.5" />
        {t("actions.art")}
      </button>
      <PrintingDeckUsage
        scryfallId={card.scryfallId}
        cardName={card.name}
        compact
      />
      <CollectionQuantityControl
        cardName={card.name}
        quantity={card.quantity}
        onQuantityChange={handleQuantityChange}
      />
      <button
        type="button"
        onClick={() => onRemove(card)}
        className="text-red-400 hover:text-red-300 text-xs"
        aria-label={t("actions.removeCardFromCollection", {
          name: card.name,
        })}
      >
        {t("actions.remove")}
      </button>
    </div>
  );
}
