/**
 * What Scryfall says of pinned printings, through the shared card cache (I-57 slice 11).
 *
 * Deck building, server only. All the pins asked about share requests of 75, and a printing read in
 * the last day costs none. It tells a printing Scryfall no longer has, which leaves its card to the
 * rule, from one it gave no answer for, which must not be passed over.
 *
 * @module printing/pinned-cards
 */
import "server-only";
import { isRecord } from "@/lib/guards";
import { getCardCollection } from "@/lib/scryfall/client";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { cardsThroughCardCache } from "@/lib/scryfall/platform-card-reader";
import { CARD_CACHE } from "@/lib/scryfall/shared-cache";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { isDigitalOnly } from "./choose-printing";

/** What a pinned printing came to. */
export type PinnedCardRead =
  | { readonly state: "served"; readonly card: ScryfallCard }
  /** Not on Scryfall any more, or on no paper: a paper deck cannot take it (requirement 1.2). */
  | { readonly state: "gone" }
  /** No answer: nobody can tell. */
  | { readonly state: "unknown" };

/** The ids a `/cards/collection` answer lists as not found. */
function notFoundIn(answer: unknown): readonly string[] {
  if (!isRecord(answer) || !Array.isArray(answer.not_found)) return [];
  return answer.not_found.flatMap((entry: unknown) =>
    isRecord(entry) && typeof entry.id === "string" ? [entry.id] : []
  );
}

/**
 * @param ids - the printings, each once
 * @returns the reading of any of these ids; never throws for Scryfall
 */
export async function readPinnedCards(
  ids: readonly string[]
): Promise<(id: string) => PinnedCardRead> {
  const notFound = new Set<string>();
  const reader = cardsThroughCardCache({
    cache: CARD_CACHE,
    fetchCollection: async (asked) => {
      const answer: unknown = await getCardCollection(
        asked.map((id) => ({ id }))
      );
      for (const id of notFoundIn(answer)) notFound.add(id);
      return answer;
    },
    now: () => new Date(),
  });
  const read =
    ids.length > 0
      ? await reader.read(ids)
      : { kind: "read" as const, cards: [] };
  const cards = new Map(
    read.kind === "read"
      ? read.cards.filter(isScryfallCard).map((card) => [card.id, card])
      : []
  );
  return (id) => {
    const card = cards.get(id);
    if (card) {
      return isDigitalOnly(card)
        ? { state: "gone" }
        : { state: "served", card };
    }
    return { state: notFound.has(id) ? "gone" : "unknown" };
  };
}
