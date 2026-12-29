/**
 * What a Prisma stub answers for a deck that deck search does not list: no deck to list, and no row
 * to remove (`syncDeckSearchRows`, the last call of every deck write).
 *
 * For the route tests that stub Prisma call by call and look at something else. What a listed deck
 * gets is pinned in `src/lib/community/deck-search/`.
 *
 * @module test/no-search-row
 */

/** `deck.findMany` as the search row reads it: the deck is private. */
export const noDeckToList = { findMany: () => Promise.resolve([]) };

/** The search row's own table: it holds nothing. */
export const noSearchRow = {
  publicDeckSearch: { deleteMany: () => Promise.resolve({ count: 0 }) },
};

/** The delegates a stubbed transaction writes a deck through. */
interface DeckWriteDelegates {
  readonly deck: object;
  readonly deckCard?: object;
}

/**
 * An interactive transaction on stubbed delegates, for a deck search does not list. It rolls nothing
 * back: `deck-cards-db-fake.ts` does.
 *
 * ```ts
 * stubPrisma(await importOriginal(), { deck, $transaction: privateDeckTransaction({ deck }) });
 * ```
 *
 * @param delegates - what the test answers; its own `deck.findMany` wins
 */
export function privateDeckTransaction(delegates: DeckWriteDelegates) {
  const tx = {
    ...noSearchRow,
    ...delegates,
    deck: { ...noDeckToList, ...delegates.deck },
  };
  return (run: (client: typeof tx) => Promise<unknown>) => run(tx);
}
