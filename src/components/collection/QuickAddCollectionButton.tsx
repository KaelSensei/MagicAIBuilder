"use client";
/**
 * QuickAddCollectionButton — one-click add to collection from search results.
 * Shows "Own" when the card is not owned, and a check with the owned count when it is.
 */
import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Check } from "lucide-react";
import { useSession } from "next-auth/react";
import { useToastStore } from "@/hooks/useToast";
import { signedOutToast } from "@/hooks/signed-out-toast";
import { useCollectionStore } from "@/lib/collection/store";
import { cn } from "@/components/ui/utils";
import { getListedImageUri } from "@/lib/scryfall/images";
import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";

interface QuickAddCollectionButtonProps {
  readonly card: ScryfallCard;
  readonly className?: string;
}

/**
 * Hands the keyboard from the "Own" button to the badge that takes its place,
 * instead of dropping it on the page's top (WCAG 2.2 SC 2.4.3,
 * https://www.w3.org/TR/WCAG22/#focus-order, read 2026-12-23). A player who
 * went elsewhere while the card was being saved stays there, and a press of the
 * mouse, which shows no focus, moves none.
 *
 * @returns the refs of the button and of the badge
 */
function useFocusHandOver() {
  const hadFocus = useRef(false);
  const buttonRef = useCallback((button: HTMLButtonElement) => {
    // React runs this before it takes the button off the page, and the badge's
    // ref after the badge is on it.
    return () => {
      hadFocus.current = button.matches(":focus-visible");
    };
  }, []);
  const badgeRef = useCallback((badge: HTMLSpanElement | null) => {
    if (badge && hadFocus.current) badge.focus();
    hadFocus.current = false;
  }, []);
  return { buttonRef, badgeRef };
}

/**
 * Adds one copy of a search result to the signed-in player's collection.
 *
 * The button is at least 24 px tall (WCAG 2.2 SC 2.5.8, I-04 accessibility
 * bundle 5): it sits over the card image's own button, so the spacing
 * exception for a smaller target does not apply.
 *
 * Its label and its name come from the player's catalogue, so a French page
 * never shows the English word (I-04 AC-04-07). The name adds the card's,
 * "Own Sol Ring", because a result grid holds one button per tile and a screen
 * reader must tell them apart (AC-04-08). It starts with the visible label, as
 * WCAG 2.2 SC 2.5.3 (Label in Name) asks, so a voice command can say it.
 *
 * Once the card is owned, the badge shows a check and the count. A screen
 * reader hears one sentence instead, "You own 2 copies of Sol Ring": the bare
 * count is hidden from it, and its `title` alone is not read reliably (WCAG 2.2
 * SC 1.1.1 and 1.3.1, I-04 accessibility).
 *
 * "Added!" shows only once the server has saved the card. An add it did not
 * save raises an error toast, and the button stays, to press again (I-06
 * AC-06-04). Once the session has ended no press can work, and the toast links
 * to sign-in instead.
 *
 * @param props - The card to add, and the placement classes of the caller
 * @returns The "Own" button, the owned count once the card is owned, or nothing for a guest
 */
export function QuickAddCollectionButton({
  card,
  className,
}: QuickAddCollectionButtonProps) {
  const t = useTranslations("collection.quickAdd");
  const tNotSaved = useTranslations("collection.notSaved");
  const { data: session } = useSession();
  const getTotalOwned = useCollectionStore((s) => s.getTotalOwned);
  const addToCollection = useCollectionStore((s) => s.addToCollection);
  const [justAdded, setJustAdded] = useState(false);
  const { buttonRef, badgeRef } = useFocusHandOver();

  const owned = getTotalOwned(card.id);

  const handleClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      const outcome = await addToCollection({
        scryfallId: card.id,
        name: card.name,
        quantity: 1,
        price: priceUsdOf(card),
        imageUri: getListedImageUri(card.image_uris, "grid") ?? "",
      });
      if (outcome === "failed") {
        const { sessionEnded } = useCollectionStore.getState();
        useToastStore
          .getState()
          .add(
            "error",
            sessionEnded
              ? signedOutToast(card.name)
              : tNotSaved("added", { name: card.name })
          );
        return;
      }
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    },
    [card, addToCollection, tNotSaved]
  );

  if (!session?.user) return null;

  if (owned > 0 || justAdded) {
    return (
      <span
        ref={badgeRef}
        tabIndex={-1}
        className={cn(
          "inline-flex items-center gap-0.5 text-[0.6875rem] font-medium text-[var(--tone-success)] bg-[var(--tone-success-fill)] border border-[var(--tone-success-border)] rounded px-1.5 py-0.5",
          className
        )}
        title={t("owned", { count: owned })}
      >
        <Check className="w-2.5 h-2.5" aria-hidden="true" />
        {justAdded ? t("added") : (
          <>
            <span aria-hidden="true">{owned}</span>
            <span className="sr-only">
              {t("ownedCard", { count: owned, name: card.name })}
            </span>
          </>
        )}
      </span>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={handleClick}
      className={cn(
        "inline-flex min-h-6 items-center gap-0.5 text-[0.6875rem] font-medium text-[var(--accent-text)] bg-[var(--accent)]/10 border border-[var(--accent)]/30 rounded px-1.5 py-0.5 hover:bg-[var(--accent)]/20 transition-colors",
        className
      )}
      aria-label={t("ownCard", { name: card.name })}
      title={t("add")}
    >
      <Plus className="w-2.5 h-2.5" />
      {t("own")}
    </button>
  );
}
