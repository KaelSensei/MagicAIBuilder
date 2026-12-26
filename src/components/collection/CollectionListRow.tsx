"use client";
/**
 * One owned row of the collection page's list, a stacked card on a phone.
 *
 * Collection context, page UI.
 *
 * @module components/collection/CollectionListRow
 */
import { memo, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Image as ImageIcon, Trash2 } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { CollectionCardTooltip } from "./CollectionCardTooltip";
import { CollectionQuantityControl } from "./CollectionQuantityControl";
import { PrintingDeckUsage } from "./PrintingDeckUsage";
import { useRowPrices } from "./useRowPrices";
import type { CollectionRowProps } from "./collection-row-props";

/**
 * A list row's icon button. Shown on hover, on keyboard focus and on screens
 * without hover, where a hover-only control never appears; 24 px, 32 px on
 * touch, as the deck editor's remove buttons (WCAG 2.2 SC 2.4.7, 2.5.8), and
 * 44 px on a coarse pointer, as a primary control on a phone (I-117).
 */
const LIST_ROW_ACTION_CLASS =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 [@media(hover:none)]:h-8 [@media(hover:none)]:w-8 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 transition-opacity text-[var(--text-secondary)]";

/** The list row's "Change art" button, beside the card's name. */
const LIST_ROW_CHANGE_ART_CLASS = cn(
  LIST_ROW_ACTION_CLASS,
  "border border-transparent hover:border-[var(--line)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]"
);

/** The list row's "Remove" button, in its last column. */
const LIST_ROW_REMOVE_CLASS = cn(
  LIST_ROW_ACTION_CLASS,
  "hover:bg-[var(--tone-danger-fill)] hover:text-[var(--tone-danger)]"
);

/**
 * A list row's foil, condition or value. Below `sm` the row is a stacked card
 * whose column headings are hidden (I-117 4.1), so the figure shows its
 * heading, from `data-label`, before itself.
 */
const LIST_ROW_FIGURE_CLASS =
  "text-sm text-[var(--text-secondary)] max-sm:before:content-[attr(data-label)] max-sm:before:mr-2 max-sm:before:text-xs max-sm:before:uppercase";

/**
 * One owned row in the list: name, copies, foil, condition and what the copies
 * are worth. Ordered by the price of one copy, a row of several says that price
 * too, or the order would look wrong. Not drawn again while its row is the same.
 */
export const CollectionListRow = memo(function CollectionListRow({
  card,
  orderedBy,
  onRemove,
  onQuantityChange,
  onOpenPrintings,
}: CollectionRowProps) {
  const t = useTranslations("collection");
  const { allCopies, oneCopy } = useRowPrices(card);
  const handleQuantityChange = useCallback(
    (quantity: number) => onQuantityChange(card, quantity),
    [card, onQuantityChange]
  );

  return (
    <div className="grid grid-cols-2 sm:grid-cols-[1fr_120px_80px_80px_100px_40px] sm:[@media(pointer:coarse)]:grid-cols-[1fr_144px_48px_56px_96px_44px] gap-2 px-3 py-2 rounded hover:bg-[var(--surface-hover)] items-center group">
      <div className="col-span-2 sm:col-span-1 min-w-0 flex items-center gap-2">
        <CollectionCardTooltip card={card}>
          <span className="block text-sm text-[var(--text-primary)] break-words cursor-default">
            {card.name}
          </span>
        </CollectionCardTooltip>
        <button
          type="button"
          onClick={() => {
            onOpenPrintings(card);
          }}
          className={LIST_ROW_CHANGE_ART_CLASS}
          title={t("actions.changeArt")}
          aria-label={t("actions.changeArtFor", { name: card.name })}
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>
        <PrintingDeckUsage scryfallId={card.scryfallId} cardName={card.name} />
      </div>
      {/* Qty controls */}
      <CollectionQuantityControl
        cardName={card.name}
        quantity={card.quantity}
        onQuantityChange={handleQuantityChange}
      />
      <span
        data-label={t("listHeaders.foil")}
        className={LIST_ROW_FIGURE_CLASS}
      >
        {card.foil ? (
          <span className="text-[var(--accent-text)] text-xs font-medium">
            {t("foilBadge")}
          </span>
        ) : (
          "—"
        )}
      </span>
      <span
        data-label={t("listHeaders.condition")}
        className={LIST_ROW_FIGURE_CLASS}
      >
        {card.condition ?? "—"}
      </span>
      <span
        data-label={t("listHeaders.value")}
        className={LIST_ROW_FIGURE_CLASS}
      >
        {allCopies}
        {orderedBy === "price" && oneCopy !== null && card.quantity > 1 && (
          <span className="block text-xs">{oneCopy}</span>
        )}
      </span>
      <button
        type="button"
        onClick={() => onRemove(card)}
        className={LIST_ROW_REMOVE_CLASS}
        aria-label={t("actions.removeCardFromCollection", { name: card.name })}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
});
