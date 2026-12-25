"use client";
/**
 * "Start with only the commander": the deck wizard's way to a deck that holds the chosen commander
 * and nothing else (I-54 slice 18).
 *
 * Deck building context, browser side. No model is called, so no AI build is spent. Not responsible
 * for the AI build's save, which is `use-built-deck-save.ts`.
 *
 * @module components/deck/CommanderOnlyDeckButton
 */
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { asOneDeckWrite, useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The commander to start from, and where the wizard goes once its deck exists. */
export interface CommanderOnlyDeckButtonProps {
  readonly commander: ScryfallCard;
  /** The deck is stored and active, under this id. Never called once the button is gone. */
  readonly onComplete: (deckId: string) => void;
}

/**
 * Creates the deck and seats its commander. Renders nothing while the guest deck is open: a guest
 * has one deck, and the commander would replace the one it holds. Mount it with the commander's id
 * as its `key`, so each commander gets its own deck.
 */
export function CommanderOnlyDeckButton({
  commander,
  onComplete,
}: CommanderOnlyDeckButtonProps) {
  const t = useTranslations("deck.commanderOnly");
  const isGuest = useDeckStore((s) => isGuestDeckId(s.activeDeckId ?? ""));
  const { start, creating, failed } = useCommanderOnlyDeck(
    commander,
    onComplete
  );
  if (isGuest) return null;

  return (
    <div className="w-full text-center">
      <button
        type="button"
        onClick={start}
        disabled={creating}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors disabled:opacity-60"
      >
        {creating && <Loader2 aria-hidden className="w-4 h-4 animate-spin" />}
        {t("start")}
      </button>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{t("hint")}</p>
      {failed && <ErrorLine className="mt-1 text-sm">{t("failed")}</ErrorLine>}
    </div>
  );
}

/**
 * Runs the creation once at a time. Every attempt sends the same idempotency key, so a retry after
 * a lost answer opens the deck the server already stored. When the button went away meanwhile (the
 * wizard was closed), the deck stays stored and empty, and the player's open deck is not touched.
 */
function useCommanderOnlyDeck(
  commander: ScryfallCard,
  onComplete: (deckId: string) => void
) {
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const create = async (): Promise<string | null> => {
    const { createDeck, setActiveDeck, setCommander } = useDeckStore.getState();
    const deckId = await createDeck(commander.name, {
      idempotencyKey,
      activate: false,
    });
    if (!mounted.current) return null;
    await setActiveDeck(deckId);
    await setCommander(commander);
    return mounted.current ? deckId : null;
  };

  const start = async (): Promise<void> => {
    setCreating(true);
    setFailed(false);
    try {
      const deckId = await asOneDeckWrite(create);
      if (deckId !== null) onComplete(deckId);
    } catch (error) {
      logger.error("Deck create error", "CommanderOnlyDeckButton", error);
      setFailed(true);
    } finally {
      setCreating(false);
    }
  };

  return { start, creating, failed };
}
