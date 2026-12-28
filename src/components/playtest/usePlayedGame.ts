"use client";
/**
 * What the playtest on screen plays: the deck it was opened on, or what a resumed game was dealt
 * from, which can be another version of the deck, or the deck before its last changes (I-07,
 * AC-07-148).
 *
 * Context: playtest, the UI. `PlaytestModal` reads it, so the modal itself does not ask which of
 * the two it is showing. Not responsible for: the game (`lib/playtest/store.ts`).
 *
 * @module components/playtest/usePlayedGame
 */
import { useMemo } from "react";
import type { DeckFormat } from "@/lib/deck/formats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { PlayedVersion, SavedGameSlot } from "@/lib/playtest/saved-game";
import { usePlaytestStore } from "@/lib/playtest/store";
import { useAccountId } from "@/hooks/useAccountId";

/** What is played, as the header, the advice, the tokens and the record read it. */
export interface PlayedGame {
  readonly format: DeckFormat;
  /** The saved version played; undefined for the current deck. */
  readonly savedVersion: PlayedVersion | undefined;
  /** Every card the zones can show: the main deck and the command zone. */
  readonly cards: readonly DeckCard[];
}

/**
 * @param deck - the deck the playtest was opened on
 * @param savedVersion - the saved version `deck` was built from, if any
 */
export function usePlayedGame(
  deck: Deck,
  savedVersion: PlayedVersion | undefined
): PlayedGame {
  const resumed = usePlaytestStore((state) => state.resumed);
  const setup = usePlaytestStore((state) => state.setup);

  return useMemo(() => {
    if (resumed === null || setup === null) {
      return {
        format: deck.format,
        savedVersion,
        cards: [deck.commander, deck.partner, ...deck.cards].filter(
          (card) => card !== null
        ),
      };
    }
    return {
      format: resumed.format,
      savedVersion: resumed.version ?? undefined,
      cards: [...setup.commandZone, ...setup.trialCards, ...setup.cards],
    };
  }, [resumed, setup, deck, savedVersion]);
}

/**
 * Where this player's saved game of the deck, or of one of its builds, is kept; null for a guest,
 * who has none.
 */
export function useSavedGameSlot(
  deckId: string,
  buildId?: string
): SavedGameSlot | null {
  const accountId = useAccountId();
  return useMemo(
    () => (accountId === null ? null : { accountId, deckId, buildId }),
    [accountId, deckId, buildId]
  );
}
