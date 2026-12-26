"use client";
/**
 * The name of the deck a signed-out player keeps in this browser, when it holds
 * a card.
 *
 * @module hooks/useGuestDeckName
 */
import { useSyncExternalStore } from "react";
import { useShownDeckName } from "@/hooks/useShownDeckName";
import { deckHoldsACard } from "@/lib/deck/empty-deck";
import { loadGuestDeck } from "@/lib/deck/guest-deck";

/** Another tab saved the deck: the browser says so to every other one. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readName(): string | null {
  const deck = loadGuestDeck();
  return deck !== null && deckHoldsACard(deck) ? deck.name : null;
}

/** @returns the name, or `null` without such a deck and while the server renders */
export function useGuestDeckName(): string | null {
  const shownName = useShownDeckName();
  const stored = useSyncExternalStore(subscribe, readName, () => null);
  return stored === null ? null : shownName(stored);
}
