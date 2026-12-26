"use client";
/**
 * The guest decks this browser set aside when another took their place, each
 * with the way to open it again or to delete it.
 *
 * Identity (`components/onboarding`), at the top of the guest builder. Not
 * responsible for keeping the decks (`deck/guest-decks-aside`).
 *
 * @module onboarding/GuestDecksAside
 */
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DIALOG_CLOSE_TARGET } from "@/components/ui/dialog-layout";
import { focusRingClassName } from "@/components/ui/focus";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useShownDeckName } from "@/hooks/useShownDeckName";
import { useToastStore } from "@/hooks/useToast";
import { countDeckCards } from "@/lib/deck/deck-size";
import { forgetDeckAside, readDecksAside } from "@/lib/deck/guest-decks-aside";
import type { Deck } from "@/lib/deck/types";
import { bringBackDeckAside } from "@/lib/precon/open-working-copy";

/** The list; hidden for the visit once closed, and gone when no deck is aside. */
export function GuestDecksAside() {
  const t = useTranslations("onboarding.aside");
  const shownName = useShownDeckName();
  const addToast = useToastStore((state) => state.add);
  const section = useRef<HTMLElement>(null);
  const [decks, setDecks] = useState(readDecksAside);
  const [asked, setAsked] = useState<Deck | null>(null);
  const [isClosed, setIsClosed] = useState(false);

  /** The pressed button leaves with its row, so the list itself takes the focus. */
  function refresh(): void {
    setDecks(readDecksAside());
    section.current?.focus();
  }

  function bringBack(deck: Deck): void {
    if (!bringBackDeckAside(deck)) {
      addToast("error", t("notKept"));
      return;
    }
    addToast("success", t("broughtBack", { name: shownName(deck.name) }));
    refresh();
  }

  function deleteAsked(): void {
    if (asked) forgetDeckAside(asked);
    setAsked(null);
    refresh();
  }

  if (isClosed || decks.length === 0) return null;
  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-label={t("title")}
      className="flex items-start gap-2 border-b border-[var(--line)] px-3 py-2 text-xs text-[var(--text-secondary)] outline-none md:px-4"
    >
      <div className="min-w-0 flex-1">
        <p>{t("title")}</p>
        <ul className="max-h-24 overflow-y-auto">
          {decks.map((deck) => (
            <AsideDeckRow
              key={deck.createdAt.getTime()}
              deck={deck}
              onBringBack={() => bringBack(deck)}
              onDelete={() => setAsked(deck)}
            />
          ))}
        </ul>
      </div>
      <button
        type="button"
        aria-label={t("close")}
        onClick={() => setIsClosed(true)}
        className={cn(
          DIALOG_CLOSE_TARGET,
          "shrink-0 rounded hover:text-[var(--text-primary)]",
          focusRingClassName
        )}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <ConfirmDialog
        open={asked !== null}
        title={t("deleteNamed", { name: shownName(asked?.name ?? "") })}
        confirmLabel={t("delete")}
        busy={false}
        onConfirm={deleteAsked}
        onClose={() => setAsked(null)}
        returnFocusFallback={() => section.current}
      >
        {t("deleteWarning")}
      </ConfirmDialog>
    </section>
  );
}

/** One deck set aside: its name, its size and its two buttons. */
function AsideDeckRow({
  deck,
  onBringBack,
  onDelete,
}: {
  readonly deck: Deck;
  readonly onBringBack: () => void;
  readonly onDelete: () => void;
}) {
  const t = useTranslations("onboarding.aside");
  const name = useShownDeckName()(deck.name);
  return (
    <li className="flex flex-wrap items-center gap-x-3">
      <span className="min-w-0 break-words text-[var(--text-primary)]">
        {t("deck", { name, count: countDeckCards(deck) })}
      </span>
      <Button
        variant="ghost"
        aria-label={t("bringBackNamed", { name })}
        className={cn("px-2 py-1 text-xs", TOUCH_MIN_HEIGHT)}
        onClick={onBringBack}
      >
        {t("bringBack")}
      </Button>
      <Button
        variant="ghost"
        aria-label={t("deleteNamed", { name })}
        className={cn("px-2 py-1 text-xs", TOUCH_MIN_HEIGHT)}
        onClick={onDelete}
      >
        {t("delete")}
      </Button>
    </li>
  );
}
