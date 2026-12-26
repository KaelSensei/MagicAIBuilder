"use client";
/**
 * ShoppingListModal — lists all missing cards with prices, copy/export.
 */
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_FOOTER,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import type { Deck } from "@/lib/deck/types";
import { buildShoppingList } from "@/lib/collection/shopping-list";
import { useAcquisitionIntent } from "@/hooks/useAcquisitionIntent";
import { ShoppingListActions } from "./ShoppingListActions";
import { ShoppingListRow } from "./ShoppingListRow";

/** The deck to buy for, what the player owns, and who hears the list close. */
export interface ShoppingListModalProps {
  readonly deck: Deck;
  readonly ownedQuantities: Readonly<Record<string, number>>;
  readonly ownerId: string;
  readonly onClose: () => void;
}

export function ShoppingListModal({
  deck,
  ownedQuantities,
  ownerId: _ownerId,
  onClose,
}: ShoppingListModalProps) {
  const t = useTranslations("deck");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const { intentById, setIntent } = useAcquisitionIntent(deck.id);

  // USD, like every other price surface (technical.md, "Money").
  const money = (value: number) =>
    format.number(value, { style: "currency", currency: "USD" });

  const items = useMemo(
    () =>
      buildShoppingList(
        deck.cards,
        deck.commander,
        deck.partner,
        ownedQuantities
      ),
    [deck.cards, deck.commander, deck.partner, ownedQuantities]
  );

  const buyNowItems = useMemo(
    () => items.filter((item) => intentById[item.scryfallId] === undefined),
    [items, intentById]
  );
  const deferredCount = items.length - buyNowItems.length;

  const { totalCost, unpricedQuantity, pricedQuantity } = useMemo(() => {
    let totalCost = 0;
    let unpricedQuantity = 0;
    let pricedQuantity = 0;
    for (const item of buyNowItems) {
      if (item.price === null) unpricedQuantity += item.quantity;
      else {
        pricedQuantity += item.quantity;
        totalCost += item.price * item.quantity;
      }
    }
    return { totalCost, unpricedQuantity, pricedQuantity };
  }, [buyNowItems]);

  let totalLabel = t("buyList.approx", { amount: money(totalCost) });
  if (buyNowItems.length === 0 && items.length > 0) {
    totalLabel = t("buyList.nothingPlanned");
  } else if (pricedQuantity === 0 && unpricedQuantity > 0) {
    totalLabel = t("buyList.priceUnavailable");
  }

  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 z-40" />
        <Dialog.Content
          className={cn(
            DIALOG_POSITION,
            "sm:w-[520px] sm:max-w-[92vw] sm:max-h-[85vh] bg-[var(--surface)] border border-[var(--line)] rounded-t-xl sm:rounded-xl shadow-2xl flex flex-col"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--line)]">
            <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
              {t("buyList.title", { count: items.length })}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={tCommon("actions.close")}
                className={cn(
                  DIALOG_CLOSE_TARGET,
                  "p-1.5 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                )}
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            {t("buyList.description")}
          </Dialog.Description>
          {items.length > 0 && (
            <p className="px-5 pt-3 text-[0.6875rem] text-[var(--text-secondary)]">
              {t("buyList.intentSaved")}
            </p>
          )}

          {/* Card list: it scrolls between the title and the totals, and keeps some height in a
              low window, where the whole dialog scrolls instead. */}
          <div className="min-h-40 flex-1 overflow-y-auto px-5 py-3">
            {items.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)] text-center py-8">
                {t("buyList.ownAll")}
              </p>
            ) : (
              <div className="space-y-1">
                {items.map((item) => (
                  <ShoppingListRow
                    key={item.scryfallId}
                    item={item}
                    money={money}
                    intent={intentById[item.scryfallId]}
                    onSetIntent={(mode) => setIntent(item.scryfallId, mode)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Footer — totals + actions */}
          <div
            className={cn(
              DIALOG_FOOTER,
              "border-t border-[var(--line)] px-5 py-3 space-y-3"
            )}
          >
            {deferredCount > 0 && (
              <p className="text-[0.6875rem] text-[var(--text-secondary)]">
                {t("buyList.deferredCount", { count: deferredCount })}
              </p>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--text-secondary)]">
                {unpricedQuantity > 0 ? t("buyList.knownSubtotal") : t("buyList.totalToBuy")}
                {unpricedQuantity > 0 && (
                  <span className="text-[0.6875rem] ml-1 text-[var(--tone-warning)]">
                    {t("buyList.withoutPrice", { count: unpricedQuantity })}
                  </span>
                )}
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {totalLabel}
              </span>
            </div>

            <ShoppingListActions items={buyNowItems} deckName={deck.name} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
