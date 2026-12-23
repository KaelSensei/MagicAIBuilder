"use client";
/**
 * What the builder's panels show: the panel on a phone, the editor's zone, the
 * in-deck filter, and the press on a figure of the statistics that sets all
 * three to show its cards (I-37 requirement 10.2).
 *
 * @module components/builder/useBuilderPanels
 */
import { useCallback, useState } from "react";
import type { BuilderMobilePanel } from "@/components/builder/BuilderMobileTabBar";
import type { ShowInDeck } from "@/components/deck/ShowInDeck";
import { useDeckFilterState } from "@/hooks/useDeckFilterState";
import { copiesByName, NO_DECK_FILTER } from "@/lib/deck/deck-view-filter";
import type { Deck, DeckZone } from "@/lib/deck/types";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";

/**
 * The state of the builder's panels.
 *
 * @param deck - the open deck; null while it loads
 */
export function useBuilderPanels(deck: Deck | null) {
  // Here, not in the editor, so that a card added from the search goes to the open zone.
  const [activeZone, setActiveZone] = useState<DeckZone>("main");
  const [mobilePanel, setMobilePanel] = useState<BuilderMobilePanel>("deck");
  const filterState = useDeckFilterState();
  const { openSession } = filterState;

  // The figure counts the whole deck: whatever filter was on makes way for its own.
  const showInDeck = useCallback<ShowInDeck>(
    (part) => {
      if (!deck) return;
      setActiveZone("main");
      setMobilePanel("deck");
      openSession({
        deckId: deck.id,
        filter: { ...NO_DECK_FILTER, ...part },
        known: copiesByName(
          cardsFromZoneSource(deck).filter((card) => card.zone === "main")
        ),
      });
    },
    [deck, openSession]
  );

  return {
    activeZone,
    setActiveZone,
    mobilePanel,
    setMobilePanel,
    filterState,
    showInDeck,
  };
}
