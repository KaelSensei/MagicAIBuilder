/**
 * Opens a sample deck as the player's own (I-39 requirements 1.2, 4.2, 4.3).
 *
 * Identity (first run), use case. Loaded on the press, with the lists
 * (`useOpenSampleDeck`). A signed-in player gets a new account deck, written
 * in one request. A guest has one open deck: the sample takes its place, and a
 * deck that holds cards is set aside first (`guest-decks-aside.ts`), unless it
 * is a sample left as it was opened, which can be opened again.
 *
 * @module onboarding/open-sample-deck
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
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import type { SealedList } from "@/lib/precon/foundations-commander/sealed-list";
import { TRAMPLESAURUS_REX } from "@/lib/precon/foundations-commander/tramplesaurus-rex";
import { sampleDeckCopy, type SampleDeckWords } from "./sample-deck-copy";
import type { SampleDeckId } from "./sample-decks";
import { isUnchangedSample, rememberOpenedSample } from "./unchanged-sample";

const LISTS: Readonly<Record<SampleDeckId, SealedList>> = {
  "calling-all-angels": CALLING_ALL_ANGELS,
  "tramplesaurus-rex": TRAMPLESAURUS_REX,
};

/** Which sample to open, for whom, and how to label it. */
export interface OpenSampleDeckRequest {
  readonly id: SampleDeckId;
  readonly isSignedIn: boolean;
  readonly words: SampleDeckWords;
}

/** How the opening ended. */
export type OpenSampleDeckOutcome =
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
 * Reads the sample's cards, in one request for its printings, then opens the
 * copy. Never throws.
 */
export async function openSampleDeck({
  id,
  isSignedIn,
  words,
}: OpenSampleDeckRequest): Promise<OpenSampleDeckOutcome> {
  try {
    const list = LISTS[id];
    const cards = await fetchCardsByIdInBatches(
      [list.commander, ...list.main].map(([scryfallId]) => scryfallId)
    );
    const copy = sampleDeckCopy(list, cards, words);
    if (copy === null) {
      logger.error("A card of the sample was not found", "openSampleDeck", {
        id,
      });
      return { kind: "failed" };
    }
    return isSignedIn ? await openInAccount(copy) : openAsGuest(copy);
  } catch (error) {
    logger.error("Could not open the sample", "openSampleDeck", error);
    return { kind: "failed" };
  }
}

async function openInAccount(copy: Deck): Promise<OpenSampleDeckOutcome> {
  // A new key each time: a second press on the same sample is a second copy.
  const saved = await createDeckWithCards(
    createDeckBodyOf(copy),
    `sample-${crypto.randomUUID()}`
  );
  return { kind: "opened", deckId: saved.id, setAside: null };
}

function openAsGuest(copy: Deck): OpenSampleDeckOutcome {
  const current = openGuestDeck();
  const kept =
    current !== null && deckHoldsACard(current) && !isUnchangedSample(current)
      ? current
      : null;
  if (kept !== null && !setDeckAside(kept)) return { kind: "notKept" };
  showGuestDeck(copy);
  rememberOpenedSample(copy);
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
 * sample on screen gives way to the saved deck, which another tab may have
 * edited since.
 */
function openGuestDeck(): Deck | null {
  const shown = useDeckStore.getState().decks[GUEST_DECK_ID];
  if (shown !== undefined && !isUnchangedSample(shown)) return shown;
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
