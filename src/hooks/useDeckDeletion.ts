"use client";
/**
 * Deleting a deck from the decks page: the deck the player was asked about,
 * the delete once they confirm, and why it failed otherwise (I-01).
 *
 * `DeleteLibraryDeckDialog` draws this state. The deck store deletes the deck
 * but cannot speak the player's language, so this hook also tells them that
 * the deck was already gone when the server no longer had it.
 *
 * @module hooks/useDeckDeletion
 */
import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import type { DeckFailureMessages } from "@/hooks/useDeckFailureReport";
import { useToastStore } from "@/hooks/useToast";
import {
  deckRequestFailureOf,
  type DeckRequestFailure,
} from "@/lib/deck/deck-request-failure";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";

/**
 * How a failed delete reads, in the `common` catalog. The store counts a 404
 * as a deck already deleted (`deleteOnServer`), so `missing` never reaches the
 * dialog; it reads as any other failure.
 */
export const DECK_DELETE_FAILURE_MESSAGES: DeckFailureMessages = {
  "signed-out": "deckDelete.signedOut",
  missing: "deckDelete.failed",
  failed: "deckDelete.failed",
};

/** The deck a question is about, as the page shows it. */
type AskedDeck = Pick<Deck, "id" | "name">;

/** The question about one deck, and what the page and its dialog do with it. */
export interface DeckDeletionQuestion {
  /** The deck the player was asked about; null when no question is on screen. */
  readonly asked: AskedDeck | null;
  readonly busy: boolean;
  /** Why the last try failed; the deck stays. */
  readonly failure: DeckRequestFailure | null;
  /** Stable between renders. */
  readonly ask: (deck: AskedDeck) => void;
  readonly close: () => void;
  readonly confirm: () => Promise<void>;
}

/**
 * Holds the question of the decks page before a delete.
 *
 * A deck the server no longer had leaves the library too, with an
 * informational toast. A failure is logged with its raw error and kept for the
 * dialog, which stays open.
 *
 * @param onDeleted - runs once a deck has left the library
 */
export function useDeckDeletion(onDeleted: () => void): DeckDeletionQuestion {
  const t = useTranslations("common");
  const deleteDeck = useDeckStore((s) => s.deleteDeck);
  const addToast = useToastStore((s) => s.add);
  const [asked, setAsked] = useState<AskedDeck | null>(null);
  const ask = useCallback((deck: AskedDeck) => setAsked(deck), []);

  const remove = async (): Promise<DeckRequestFailure | null> => {
    if (asked === null) return null;
    try {
      const deletion = await deleteDeck(asked.id);
      if (deletion === "alreadyDeleted")
        addToast("info", t("deckDelete.alreadyDeleted"));
      return null;
    } catch (error) {
      logger.error("Unexpected error", "deleteDeck", error);
      return deckRequestFailureOf(error);
    }
  };
  const { busy, failure, confirm, reset } = useConfirmedAction(remove, () => {
    setAsked(null);
    onDeleted();
  });

  const close = () => {
    setAsked(null);
    reset();
  };

  return { asked, busy, failure, ask, close, confirm };
}
