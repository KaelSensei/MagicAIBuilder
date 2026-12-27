"use client";
/**
 * The deck store as an import writes to it: the text and the URL import share it, so both add,
 * count and refuse cards the same way (`deck-import.ts`).
 *
 * @module components/deck/use-deck-import-actions
 */
import type { DeckImportActions } from "@/components/deck/deck-import";
import { printingsForOpenDeck } from "@/components/deck/printings-for-open-deck";
import { useDeckStore } from "@/lib/deck/store";

/** The open deck as the store holds it now, read after an import's command-zone setter settles. */
function readOpenDeck() {
  const { activeDeckId, decks } = useDeckStore.getState();
  return activeDeckId ? decks[activeDeckId] : undefined;
}

/**
 * The store actions an import calls on the open deck.
 *
 * @returns The actions `importIntoDeck` takes
 */
export function useDeckImportActions(): DeckImportActions {
  const addCard = useDeckStore((state) => state.addCard);
  const setCommander = useDeckStore((state) => state.setCommander);
  const setPartner = useDeckStore((state) => state.setPartner);
  const setCompanion = useDeckStore((state) => state.setCompanion);
  return {
    addCard,
    setCommander,
    setPartner,
    setCompanion,
    openDeck: readOpenDeck,
    printingsByRule: printingsForOpenDeck,
  };
}
