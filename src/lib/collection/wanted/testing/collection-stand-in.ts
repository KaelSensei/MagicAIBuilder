/**
 * Scryfall's `/cards/collection` over a few cards, for a test that pastes a list.
 *
 * @module collection/wanted/testing/collection-stand-in
 */
import { http, HttpResponse } from "msw";
import type {
  ScryfallCard,
  ScryfallCollectionIdentifier,
} from "@/lib/scryfall/types";

const answers =
  ({ id, name, set, collector_number }: ScryfallCollectionIdentifier) =>
  (card: ScryfallCard): boolean => {
    if (id !== undefined) return card.id === id;
    if (name === undefined) {
      return card.set === set && card.collector_number === collector_number;
    }
    // Scryfall finds a card by its front face, not by "Front // Back" (`name-index.ts`).
    return card.name.split(" // ")[0].toLowerCase() === name.toLowerCase();
  };

/**
 * @param cards - the catalogue: of several printings, a name finds the first
 * @param requests - takes the identifiers of each request, in order
 */
export const collectionOf = (
  cards: readonly ScryfallCard[],
  requests: (readonly ScryfallCollectionIdentifier[])[] = []
) =>
  http.post<never, { identifiers: ScryfallCollectionIdentifier[] }>(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = await request.json();
      requests.push(identifiers);
      return HttpResponse.json({
        object: "list",
        not_found: [],
        data: identifiers.flatMap((asked) => cards.find(answers(asked)) ?? []),
      });
    }
  );
