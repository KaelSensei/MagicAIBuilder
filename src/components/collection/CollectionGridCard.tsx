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
import { cn } from "@/components/ui/utils";
import type { ImageLoading } from "@/lib/ui/first-screen-images";
import { CollectionQuantityControl } from "./CollectionQuantityControl";
import { PrintingDeckUsage } from "./PrintingDeckUsage";
import type { CollectionRowProps } from "./collection-row-props";
import { useRowPrices } from "./useRowPrices";

interface CollectionGridCardProps extends CollectionRowProps {
  /** When the image loads; as the player reaches it unless told otherwise. */
  readonly imageLoading?: ImageLoading;
}

/** The figure the grid is ordered by, under the card's name. */
const FIGURE_CLASS = "text-xs text-[var(--text-secondary)] tabular-nums";

/**
 * The controls lie over the image on hover and on keyboard focus. A touch
 * screen has no hover: there they stand under the image, always shown and
 * 44 px each (I-117 requirement 6.1), so that they do not hide the card.
 */
const CONTROLS_CLASS = cn(
  "absolute inset-0 flex min-w-0 flex-col items-center justify-center gap-2 rounded-[var(--lumen-radius-lg)] bg-black/60 p-2 text-white opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100",
  "[@media(pointer:coarse)]:static [@media(pointer:coarse)]:flex-row [@media(pointer:coarse)]:flex-wrap [@media(pointer:coarse)]:gap-1 [@media(pointer:coarse)]:bg-transparent [@media(pointer:coarse)]:px-0 [@media(pointer:coarse)]:text-[var(--text-primary)] [@media(pointer:coarse)]:opacity-100",
  "[@media(pointer:coarse)]:[&_:is(button,input)]:min-h-11 [@media(pointer:coarse)]:[&_:is(button,input)]:min-w-11 [@media(pointer:coarse)]:[&_button]:justify-center"
);

/**
 * One owned row in the grid; its controls show on hover, on keyboard focus and
 * on a touch screen. Ordered by value or by price, it says that figure under its name. Not drawn
 * again while its row is the same.
 */
export const CollectionGridCard = memo(function CollectionGridCard({
  card,
  orderedBy,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
  imageLoading,
}: CollectionGridCardProps) {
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
            imageLoading={imageLoading}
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
      {/* On a touch screen the controls, right under the image, say the name. */}
      <p className="mt-2 text-xs break-words font-medium text-[var(--text-primary)] [@media(pointer:coarse)]:hidden">
        {card.name}
      </p>
      {orderedBy === "value" && <p className={FIGURE_CLASS}>{allCopies}</p>}
      {orderedBy === "price" && (
        <p className={FIGURE_CLASS}>{oneCopy ?? "—"}</p>
      )}
    </div>
  );
});

/** The card's controls, over its image or under it ({@link CONTROLS_CLASS}). */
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
    <fieldset
      aria-label={t("actions.cardActions", { name: card.name })}
      className={CONTROLS_CLASS}
    >
      <p className="max-w-full text-center text-xs leading-tight font-medium break-words [@media(pointer:coarse)]:w-full">
        {card.name}
      </p>
      <button
        type="button"
        onClick={() => {
          onOpenPrintings(card);
        }}
        className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-white/15 hover:bg-white/25 [@media(pointer:coarse)]:border [@media(pointer:coarse)]:border-[var(--line)] [@media(pointer:coarse)]:bg-[var(--surface)]"
        aria-label={t("actions.changeArtFor", { name: card.name })}
      >
        <ImageIcon className="w-3.5 h-3.5" />
        {t("actions.art")}
      </button>
      <PrintingDeckUsage
        scryfallId={card.scryfallId}
        cardName={card.name}
        compact
      />
      {/* On a line of its own under a finger: the three buttons share the one above. */}
      <div className="[@media(pointer:coarse)]:order-last">
        <CollectionQuantityControl
          cardName={card.name}
          quantity={card.quantity}
          onQuantityChange={handleQuantityChange}
        />
      </div>
      <button
        type="button"
        onClick={() => onRemove(card)}
        className="text-[var(--tone-danger)] hover:underline text-xs"
        aria-label={t("actions.removeCardFromCollection", {
          name: card.name,
        })}
      >
        {t("actions.remove")}
      </button>
    </fieldset>
  );
}
