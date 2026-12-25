"use client";
/**
 * What the builder's panels show: the panel on a phone, the two on a tablet
 * (I-117 requirement 3.4), the editor's zone, the in-deck filter, and the press
 * on a figure of the statistics that sets them to show its cards in the deck
 * (I-37 requirement 10.2).
 *
 * @module components/builder/useBuilderPanels
 */
import { useCallback, useState } from "react";
import type { BuilderMobilePanel } from "@/components/builder/BuilderMobileTabBar";
import type { PanelsOnScreen } from "@/components/builder/panel-layout";
import type { ShowInDeck } from "@/components/deck/ShowInDeck";
import { useDeckFilterState } from "@/hooks/useDeckFilterState";
import { NO_DECK_FILTER } from "@/lib/deck/deck-view-filter";
import type { Deck, DeckZone } from "@/lib/deck/types";
import { cardsFromZoneSource } from "@/lib/deck/zone-source";
import {
  useBuilderPanelsPreferencesStore,
  type BesidePanel,
} from "@/lib/ui/builder-panels-preferences";

/**
 * The state of the builder's panels.
 *
 * @param deck - the open deck; null while it loads
 */
export function useBuilderPanels(deck: Deck | null) {
  // Here, not in the editor, so that a card added from the search goes to the open zone.
  const [activeZone, setActiveZone] = useState<DeckZone>("main");
  const [phonePanel, setPhonePanel] = useState<BuilderMobilePanel>("deck");
  // Until the player picks a pair, the panel they last used stands beside the
  // deck: a tablet turned in the middle of a search still shows the search.
  const [besideInUse, setBesideInUse] = useState<BesidePanel | null>(null);
  const besideKept = useBuilderPanelsPreferencesStore((state) => state.beside);
  const keepBeside = useBuilderPanelsPreferencesStore(
    (state) => state.showBeside
  );
  const filterState = useDeckFilterState();
  const { openSession } = filterState;

  /** Brings a panel on screen at every width; also called when it takes focus. */
  const showPanel = useCallback((panel: BuilderMobilePanel) => {
    setPhonePanel(panel);
    if (panel !== "deck") setBesideInUse(panel);
  }, []);

  /** Shows a panel beside the deck on a tablet, and remembers it. */
  const choosePair = useCallback(
    (beside: BesidePanel) => {
      keepBeside(beside);
      setBesideInUse(null);
      // The panel it replaces is no longer the one a narrower window should show.
      setPhonePanel((panel) => (panel === "deck" ? panel : beside));
    },
    [keepBeside]
  );

  const panelsOnScreen: PanelsOnScreen = {
    phonePanel,
    beside: besideInUse ?? besideKept,
  };

  // The figure counts the whole deck: whatever filter was on makes way for its own.
  const showInDeck = useCallback<ShowInDeck>(
    (part) => {
      if (!deck) return;
      setActiveZone("main");
      showPanel("deck");
      openSession({
        deckId: deck.id,
        filter: { ...NO_DECK_FILTER, ...part },
        known: cardsFromZoneSource(deck),
      });
    },
    [deck, openSession, showPanel]
  );

  return {
    activeZone,
    setActiveZone,
    panelsOnScreen,
    showPanel,
    choosePair,
    filterState,
    showInDeck,
  };
}
