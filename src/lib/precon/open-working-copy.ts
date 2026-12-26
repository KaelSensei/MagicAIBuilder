/**
 * Opens a sealed list as the player's own deck (I-17 requirement 2.1, I-39
 * requirements 1.2, 4.2 and 4.3): every published precon and the samples.
 *
 * Use case, loaded on the press. A signed-in player gets a new account deck,
 * written in one request. A guest has one open deck: the copy takes its place,
 * and a deck that holds cards is set aside first (`guest-decks-aside.ts`),
 * unless it is a copy left as it was opened, which can be opened again.
 *
 * @module precon/open-working-copy
 */
import { createDeckWithCards } from "@/lib/db/deck-api";
import { fetchCardsByIdInBatches } from "@/lib/deck/batch-fetch";
import { deckHoldsACard } from "@/lib/deck/empty-deck";
import { createDeckBodyOf } from "@/lib/deck/guest-claim";
import {
  GUEST_DECK_ID,
  loadGuestDeck,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { forgetDeckAside, setDeckAside } from "@/lib/deck/guest-decks-aside";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import type { PreconCardLine } from "./catalogue";
import { isUnchangedCopy, rememberOpenedCopy } from "./unchanged-copy";
import { workingCopyOf, type WorkingCopyWords } from "./working-copy";

/** Which list to open, for whom, and what the copy says of itself. */
export interface OpenWorkingCopyRequest {
  /** The sealed list; it is read, never changed. */
  readonly list: readonly PreconCardLine[];
  readonly isSignedIn: boolean;
  readonly words: WorkingCopyWords;
}

/** How the opening ended. */
export type OpenWorkingCopyOutcome =
  | {
      readonly kind: "opened";
      /** The deck to show in the builder. */
      readonly deckId: string;
      /** The name of the guest deck set aside for it, or `null` when none was. */
      readonly setAside: string | null;
    }
  /** The browser could not keep the guest's deck, so it is still the open one. */
  | { readonly kind: "notKept" }
  /** The cards could not be read or the account refused the deck; nothing changed. */
  | { readonly kind: "failed" };

/**
 * Reads the list's cards, one collection request per 75 printings, then opens
 * the copy. Never throws.
 */
export async function openWorkingCopy({
  list,
  isSignedIn,
  words,
}: OpenWorkingCopyRequest): Promise<OpenWorkingCopyOutcome> {
  try {
    const cards = await fetchCardsByIdInBatches(
      list.map(({ scryfallId }) => scryfallId)
    );
    const copy = workingCopyOf(list, cards, words);
    if (copy === null) {
      logger.error("The sealed list is not whole", "openWorkingCopy", {
        name: words.name,
      });
      return { kind: "failed" };
    }
    return isSignedIn ? await openInAccount(copy) : openAsGuest(copy);
  } catch (error) {
    logger.error("Could not open the copy", "openWorkingCopy", error);
    return { kind: "failed" };
  }
}

async function openInAccount(copy: Deck): Promise<OpenWorkingCopyOutcome> {
  // A new key each time: a second press on the same precon is a second copy.
  const saved = await createDeckWithCards(
    createDeckBodyOf(copy),
    `precon-copy-${crypto.randomUUID()}`
  );
  return { kind: "opened", deckId: saved.id, setAside: null };
}

function openAsGuest(copy: Deck): OpenWorkingCopyOutcome {
  const current = openGuestDeck();
  const kept =
    current !== null && deckHoldsACard(current) && !isUnchangedCopy(current)
      ? current
      : null;
  if (kept !== null && !setDeckAside(kept)) return { kind: "notKept" };
  showGuestDeck(copy);
  rememberOpenedCopy(copy);
  return {
    kind: "opened",
    deckId: GUEST_DECK_ID,
    setAside: kept?.name ?? null,
  };
}

/**
 * Opens a deck set aside again; the open one takes its place when it holds a
 * card. The deck leaves the list only once the browser holds it as the open
 * one, so a failure at any step leaves a second copy, never none.
 *
 * @returns false when the browser could not keep a deck; nothing changed then
 */
export function bringBackDeckAside(deck: Deck): boolean {
  const current = openGuestDeck();
  if (current !== null && deckHoldsACard(current) && !setDeckAside(current))
    return false;
  if (!saveGuestDeck(deck)) return false;
  showGuestDeck(deck);
  forgetDeckAside(deck);
  return true;
}

/**
 * The guest deck on screen, else the one this browser saved. An untouched
 * copy on screen gives way to the saved deck, which another tab may have
 * edited since.
 */
function openGuestDeck(): Deck | null {
  const shown = useDeckStore.getState().decks[GUEST_DECK_ID];
  if (shown !== undefined && !isUnchangedCopy(shown)) return shown;
  return loadGuestDeck() ?? shown ?? null;
}

/** Makes `deck` the guest deck, on screen and in the browser. Its undo history starts afresh. */
function showGuestDeck(deck: Deck): void {
  useDeckStore.setState((state) => ({
    activeDeckId: GUEST_DECK_ID,
    decks: { ...state.decks, [GUEST_DECK_ID]: deck },
    undoStack: state.undoStack.filter(({ deckId }) => deckId !== GUEST_DECK_ID),
  }));
}
