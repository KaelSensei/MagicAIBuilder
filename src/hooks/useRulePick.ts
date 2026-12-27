"use client";
/**
 * The printing the player's saved rule would give the card shown in the printing selector (I-57
 * slice 12, requirement 7.3).
 *
 * Deck building (client). It asks the question an added card asks (`printingByRule`), so the mark
 * cannot differ from what adding the card would do. It is one request to our server for the card,
 * whatever the number of printings, and the selector never waits for it.
 *
 * @module hooks/useRulePick
 */
import { useQuery } from "@tanstack/react-query";
import { useDeckStore } from "@/lib/deck/store";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The rule's pick. */
export interface RulePick {
  readonly printing: ScryfallCard;
  /** True when the rule leaves out every printing of the card, and this is the best one left (requirement 2.3). */
  readonly isFallback: boolean;
}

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
 *
 * @returns null for a guest, for a player who saved no rule (D-46), and while or whenever no answer
 *   tells the pick
 */
export function useRulePick({
  cardName,
  isForDeck,
  printings,
}: PickedAmong): RulePick | null {
  const deckId = useDeckStore(({ activeDeckId }) => activeDeckId);
  const { data: columns } = useQuery({
    ...ASKED_AT_EACH_OPENING,
    queryKey: ["printing-rule-pick", deckId, cardName],
    queryFn: async () => {
      if (deckId === null) return null;
      const { printingByRule } =
        await import("@/lib/printing/ask-printing-rule");
      return (await printingByRule(deckId, cardName)) ?? null;
    },
    enabled: isForDeck && deckId !== null,
  });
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
  return columns && printing
    ? { printing, isFallback: columns.printingSource === "fallback" }
    : null;
}
