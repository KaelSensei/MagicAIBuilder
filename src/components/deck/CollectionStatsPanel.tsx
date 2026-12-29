"use client";
/**
 * CollectionStatsPanel — shows owned/missing status in the deck stats sidebar.
 * Requires auth. Falls back to "sign in" message for anon users.
 *
 * It gives no count of proxies: the site stores none. "Proxy now" on the
 * shopping list is a plan for a printing the player still misses
 * (`AcquisitionIntent`), without a number of copies, so the card stays missing.
 */
import { useCallback, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useFormatter, useTranslations } from "next-intl";
import { Package, ShoppingCart, CheckCheck } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { StatTip } from "@/components/help/StatTip";
import { motion } from "@/components/ui/motion";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { signedOutAddsToast } from "@/hooks/signed-out-toast";
import { useToastStore } from "@/hooks/useToast";
import { useCollectionStore } from "@/lib/collection/store";
import {
  getMissingCollectionCards,
  summarizeDeckCollection,
} from "@/lib/collection/shopping-list";
import { ShoppingListModalSlot } from "./ShoppingListModalSlot";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { Link } from "@/i18n/navigation";

interface CollectionStatsPanelProps {
  readonly deck: Deck;
  readonly className?: string;
}

export function CollectionStatsPanel({
  deck,
  className,
}: CollectionStatsPanelProps) {
  const { data: session } = useSession();
  const format = useFormatter();
  const t = useTranslations("collection");
  const deckT = useTranslations("deck");
  const [expanded, setExpanded] = useState(false);
  const [showShoppingList, setShowShoppingList] = useState(false);

  const collectionCards = useCollectionStore((s) => s.collectionCards);
  const collectionCardsFoil = useCollectionStore((s) => s.collectionCardsFoil);
  const bulkAddToCollection = useCollectionStore((s) => s.bulkAddToCollection);
  const isSyncing = useCollectionStore((s) => s.isSyncing);

  const collectionQuantities = useMemo(() => {
    const quantities: Record<string, number> = {};
    for (const [scryfallId, card] of Object.entries(collectionCards)) {
      quantities[scryfallId] = card.quantity;
    }
    for (const [scryfallId, card] of Object.entries(collectionCardsFoil)) {
      quantities[scryfallId] = (quantities[scryfallId] ?? 0) + card.quantity;
    }
    return quantities;
  }, [collectionCards, collectionCardsFoil]);

  const quantitySummary = useMemo(
    () =>
      summarizeDeckCollection(
        deck.cards,
        deck.commander,
        deck.partner,
        collectionQuantities
      ),
    [deck.cards, deck.commander, deck.partner, collectionQuantities]
  );
  const pct = Math.round(quantitySummary.completionRatio * 100);

  /** Gather non-basic deck cards with only the quantity still missing. */
  const getMissingCards = useCallback((): DeckCard[] => {
    return getMissingCollectionCards(
      deck.cards,
      deck.commander,
      deck.partner,
      collectionQuantities
    );
  }, [deck, collectionQuantities]);

  /**
   * Adds every missing copy to the collection. Copies the server did not save
   * stay missing, so the button sends only those next time; one toast counts
   * them, in copies as the panel does (I-06 AC-06-04). Once the session has
   * ended no press can work, and the toast links to sign-in instead.
   */
  const handleMarkAllOwned = useCallback(async () => {
    const missing = getMissingCards();
    if (missing.length === 0) return;
    const inputs = missing.map((c) => ({
      scryfallId: c.scryfallId ?? c.id,
      name: c.name,
      quantity: c.quantity,
      price: c.price,
      imageUri: c.imageUri,
    }));
    const notSaved = await bulkAddToCollection(inputs);
    if (notSaved.length === 0) return;
    const count = notSaved.reduce((sum, card) => sum + (card.quantity ?? 1), 0);
    const { sessionEnded } = useCollectionStore.getState();
    useToastStore
      .getState()
      .add(
        "error",
        sessionEnded
          ? signedOutAddsToast(count)
          : t("notSaved.addedAll", { count })
      );
  }, [getMissingCards, bulkAddToCollection, t]);

  if (!session?.user) {
    return (
      <div
        className={cn(
          "rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-xs text-[var(--text-secondary)]",
          className
        )}
      >
        <Package className="w-3.5 h-3.5 inline mr-1.5" />
        {t("deckPanel.signIn")}
      </div>
    );
  }

  return (
    <>
      <ShoppingListModalSlot
        open={showShoppingList}
        loadingTitle={t("deckPanel.shoppingList", {
          count: quantitySummary.missingQuantity,
        })}
        deck={deck}
        ownedQuantities={collectionQuantities}
        ownerId={session.user.id}
        onClose={() => setShowShoppingList(false)}
      />

      <div
        className={cn(
          "rounded-lg border border-[var(--line)] bg-[var(--surface)] overflow-hidden",
          className
        )}
      >
        <h2>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Package className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <span className="text-sm font-medium text-[var(--text-primary)] flex-1 text-left">
              {t("deckPanel.title")}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              {quantitySummary.ownedQuantity}/{quantitySummary.totalQuantity}
            </span>
          </button>
        </h2>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-3 pb-3 space-y-3">
                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex flex-wrap items-center text-[var(--text-secondary)]">
                      <span>
                        {t("deckPanel.progress", {
                          owned: quantitySummary.ownedQuantity,
                          missing: quantitySummary.missingQuantity,
                        })}
                      </span>
                      <StatTip stat="cards-owned" term={t("ownership.owned")} />
                      <StatTip
                        stat="cards-missing"
                        term={t("deckPanel.missing")}
                      />
                    </div>
                    <span
                      className={cn(
                        "font-medium",
                        pct === 100
                          ? "text-[var(--tone-success)]"
                          : "text-[var(--text-primary)]"
                      )}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--border)] overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        pct === 100
                          ? "bg-[var(--tone-success)]"
                          : "bg-[var(--accent)]"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Missing cost */}
                {quantitySummary.missingQuantity > 0 && (
                  <div className="space-y-0.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        {quantitySummary.unpricedQuantity > 0
                          ? deckT("buyList.knownSubtotal")
                          : t("deckPanel.missingCost")}
                      </span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {quantitySummary.unpricedQuantity ===
                        quantitySummary.missingQuantity
                          ? deckT("buyList.priceUnavailable")
                          : `~${format.number(quantitySummary.missingCost, {
                              style: "currency",
                              currency: "USD",
                            })}`}
                      </span>
                    </div>
                    {quantitySummary.unpricedQuantity > 0 && (
                      <p className="text-[0.6875rem] text-[var(--tone-warning)]">
                        {deckT("buyList.withoutPrice", {
                          count: quantitySummary.unpricedQuantity,
                        })}
                      </p>
                    )}
                  </div>
                )}

                {/* Complete badge */}
                {pct === 100 && (
                  <div className="flex items-center gap-1.5 text-[var(--tone-success)] text-xs">
                    <StatusIcon status="ok" />
                    {t("deckPanel.complete")}
                  </div>
                )}

                {/* Shopping list button */}
                {quantitySummary.missingQuantity > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowShoppingList(true)}
                    className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg border border-[var(--accent)]/50 text-[var(--accent-text)] text-xs font-medium hover:bg-[var(--accent)]/10 transition-colors"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    {t("deckPanel.shoppingList", {
                      count: quantitySummary.missingQuantity,
                    })}
                  </button>
                )}

                {/* Ownership is global; edit it only from the collection page. */}
                <div className="flex gap-2">
                  {quantitySummary.missingQuantity > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllOwned}
                      disabled={isSyncing}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[var(--tone-success-border)] text-[var(--tone-success)] text-xs font-medium hover:bg-[var(--tone-success-fill)] transition-colors disabled:opacity-50"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {t("deckPanel.markAllOwned")}
                    </button>
                  )}
                  <Link
                    href="/collection"
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-[var(--line)] text-[var(--text-secondary)] text-xs font-medium hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    {t("actions.manage")}
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
