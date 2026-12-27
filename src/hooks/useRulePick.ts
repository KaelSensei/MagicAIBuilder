"use client";
/**
 * The printing the player's pin or saved rule would give the card shown in the printing selector
 * (I-57 slices 11 and 12, requirement 7.3).
 *
 * Deck building (client). It asks the question an added card asks (`pickOf`), so the mark
 * cannot differ from what adding the card would do. It is one request to our server for the card,
 * whatever the number of printings, and the selector never waits for it.
 *
 * @module hooks/useRulePick
 */
import { useQuery } from "@tanstack/react-query";
import { useDeckStore } from "@/lib/deck/store";
import type { PickedPrinting } from "@/lib/printing/ask-printing-rule";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** What adding the card gives: the rule's pick, or the printing pinned. */
export interface RulePick {
  readonly printing: ScryfallCard;
  /** True when the player pinned it: their rule is then not asked. */
  readonly isPinned: boolean;
  /** True when the rule leaves out every printing of the card, and this is the best one left (requirement 2.3). */
  readonly isFallback: boolean;
}

/** The pick, and what became of the card's pin. */
export interface CardPick {
  /** Null for a guest, for a player without a rule or pin (D-46), and without an answer. */
  readonly pick: RulePick | null;
  /** True when the printing pinned for the card no longer exists. */
  readonly isPinLost: boolean;
}

/** Where the answer for a card is kept, for a pin that replaces it. */
export const pickKey = (deckId: string | null, cardName: string) =>
  ["printing-rule-pick", deckId, cardName] as const;

/** The rule may change between two openings of the selector, so an answer is never kept. */
const ASKED_AT_EACH_OPENING = {
  retry: false,
  staleTime: Infinity,
  gcTime: 0,
  refetchOnWindowFocus: false,
} as const;

/** The card shown, and the printings already loaded for it. */
interface PickedAmong {
  readonly cardName: string;
  /** Whether the printing chosen enters the open deck: elsewhere the rule decides nothing. */
  readonly isForDeck: boolean;
  /** The list on screen; undefined while it loads. */
  readonly printings: readonly ScryfallCard[] | undefined;
}

/**
 * Finds the pick in the list on screen. The list may not hold it: Scryfall's first page stops at
 * 175 printings, and a French player's list holds the French ones only. That one card is then read
 * through our cache.
 */
export function useRulePick({
  cardName,
  isForDeck,
  printings,
}: PickedAmong): CardPick {
  const deckId = useDeckStore(({ activeDeckId }) => activeDeckId);
  const { data: picked } = useQuery({
    ...ASKED_AT_EACH_OPENING,
    queryKey: pickKey(deckId, cardName),
    queryFn: async (): Promise<PickedPrinting> => {
      if (deckId === null) return { isPinLost: false };
      const { pickOf } = await import("@/lib/printing/ask-printing-rule");
      return pickOf(deckId, cardName);
    },
    enabled: isForDeck && deckId !== null,
  });
  const columns = picked?.columns;
  const pickedId = columns?.scryfallId;
  const listed = printings?.find(({ id }) => id === pickedId);
  const { data: unlisted } = useQuery({
    ...ASKED_AT_EACH_OPENING,
    queryKey: ["printing-rule-pick", "card", pickedId],
    queryFn: async () => {
      if (pickedId === undefined) return null;
      const { getCardById } = await import("@/lib/scryfall/client");
      return getCardById(pickedId);
    },
    enabled: pickedId !== undefined && printings !== undefined && !listed,
  });
  const printing = listed ?? unlisted;
  const pick =
    columns && printing
      ? {
          printing,
          isPinned: columns.printingSource === "pin",
          isFallback: columns.printingSource === "fallback",
        }
      : null;
  return { pick, isPinLost: picked?.isPinLost === true };
}
