"use client";
/**
 * The player's decks that quick add offers for the typed line, and opening one
 * (I-37 slice 23).
 *
 * Deck-building context, client hook. A signed-in player's decks come from the
 * lightweight listing (`useOtherDecks`), read again each time the palette
 * opens, so a deck renamed or deleted since is right. The deck a guest keeps
 * in this browser is offered with them while another deck is open. A guest
 * without an account owns no other deck, so nothing is asked of the server.
 *
 * Opening a deck only navigates, as "New Deck" and "Duplicate" do from the
 * builder: a save under way goes on, since the page is not reloaded.
 *
 * @module hooks/useQuickOpenDecks
 */
import { useSession } from "next-auth/react";
import { useMemo } from "react";
import { useOtherDecks } from "@/hooks/useOtherDecks";
import { useShownDeckName } from "@/hooks/useShownDeckName";
import { useRouter } from "@/i18n/navigation";
import { findDecksByName } from "@/lib/deck/find-decks-by-name";
import { readClaimableGuestDeck } from "@/lib/deck/guest-claim";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { QuickAddDeck } from "@/lib/search/quick-add-options";

/** Adding a card stays quick add's first purpose: a few decks, no more. */
const MAX_DECKS = 3;

/** What the palette offers beside the cards. */
export interface QuickOpenDecks {
  /** The matching decks, the best first; empty while the listing is read. */
  readonly decks: readonly QuickAddDeck[];
  /** True when some decks could not be read, so a match may be missing. */
  readonly incomplete: boolean;
  /** Goes to the deck's builder page. */
  readonly openDeck: (deck: QuickAddDeck) => void;
}

/**
 * The deck kept in this browser, unless it is the open one or holds no card.
 *
 * @param enabled - whether the palette is open; the browser's storage is read
 *   once per opening
 * @param openDeckId - the deck open in the editor
 */
function useBrowserDeck(
  enabled: boolean,
  openDeckId: string
): readonly QuickAddDeck[] {
  const shownName = useShownDeckName();
  return useMemo(() => {
    if (!enabled || isGuestDeckId(openDeckId)) return [];
    const kept = readClaimableGuestDeck()?.deck;
    return kept ? [{ id: kept.id, name: shownName(kept.name) }] : [];
  }, [enabled, openDeckId, shownName]);
}

/**
 * Finds the player's other decks by name.
 *
 * @param input.open - whether the palette is open; closed, nothing is read
 * @param input.line - the deck name to look for; empty finds nothing
 * @returns the matching decks, whether some are missing, and the open action
 */
export function useQuickOpenDecks(input: {
  readonly open: boolean;
  readonly line: string;
}): QuickOpenDecks {
  const router = useRouter();
  const { status } = useSession();
  const openDeckId = useDeckStore((s) => s.activeDeckId) ?? "";
  const saved = useOtherDecks(openDeckId, {
    enabled: input.open && status === "authenticated",
    staleTime: 0,
  });
  const inBrowser = useBrowserDeck(input.open, openDeckId);
  const decks = useMemo(
    () =>
      findDecksByName([...saved.decks, ...inBrowser], input.line, MAX_DECKS),
    [saved.decks, inBrowser, input.line]
  );
  return {
    decks,
    incomplete: saved.isError || saved.missingCount > 0,
    openDeck: (deck) => router.push(`/builder/${deck.id}`),
  };
}
