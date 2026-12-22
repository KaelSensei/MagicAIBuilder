"use client";
/**
 * ShoppingListModal — lists all missing cards with prices, copy/export.
 */
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { X, Copy, Download, Check } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_FOOTER,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import type { Deck } from "@/lib/deck/types";
import {
  buildShoppingList,
  formatShoppingListText,
} from "@/lib/collection/shopping-list";
import { formatAcquisitionCsv } from "@/lib/collection/acquisition-csv";
import { useAcquisitionIntent } from "@/hooks/useAcquisitionIntent";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";
import { downloadTextFile } from "@/lib/download-text-file";
import { underscoreFileStem } from "@/lib/text/slug";
import { ShoppingListRow } from "./ShoppingListRow";

interface ShoppingListModalProps {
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
  const [copied, copy] = useCopyToClipboard();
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

  const handleCopy = () => {
    const text = formatShoppingListText(buyNowItems);
    void copy(text);
  };

  const handleExportCsv = () => {
    const csv = formatAcquisitionCsv(buyNowItems);
    const deckSlug = underscoreFileStem(deck.name);
    downloadTextFile(csv, `${deckSlug}-buy-now.csv`, "text/csv");
  };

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
            "sm:w-[520px] sm:max-w-[92vw] sm:max-h-[85vh] bg-[var(--surface)] border border-[var(--line)] rounded-t-xl sm:rounded-xl shadow-2xl flex flex-col overflow-hidden"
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

          {/* Card list */}
          <div className="flex-1 overflow-y-auto px-5 py-3">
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
                  <span className="text-[0.6875rem] ml-1 text-amber-400">
                    {t("buyList.withoutPrice", { count: unpricedQuantity })}
                  </span>
                )}
              </span>
              <span className="font-semibold text-[var(--text-primary)]">
                {totalLabel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={buyNowItems.length === 0}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--border)] text-sm text-[var(--text-primary)] transition-colors disabled:opacity-40"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-green-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? t("buyList.copied") : t("buyList.copyBuyNow")}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={buyNowItems.length === 0}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-sm font-medium transition-colors disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                {t("buyList.exportBuyNowCsv")}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
