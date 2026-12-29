/**
 * The builds of a page of the deck list (I-55 6.5).
 *
 * Deck building, application, on the build store. Only the decks that have a build besides the main
 * one have their cards read, a few at a time: most decks have none, and cost one query together.
 * Nothing is stored, so a change of the main build, of a build or of the bracket rules shows at once.
 *
 * @module deck/builds/listed-builds
 */
import { forEachSequential } from "@/lib/async/sequential";
import type { ListedBuilds } from "@/lib/deck/types";
import { listedBuildsOf } from "./build-figures";
import { buildCardOf } from "./build-rows";
import type { DeckBuildStore } from "./deck-build-store";

/** Decks whose cards are in memory at once. */
const DECKS_AT_ONCE = 5;

/**
 * @param userId - the owner; a deck of somebody else is left out
 * @returns the builds of each of these decks that has one besides the main build
 */
export async function listedBuilds(
  userId: string,
  deckIds: readonly string[],
  store: Pick<DeckBuildStore, "decksWithBuilds" | "readWhole">
): Promise<ReadonlyMap<string, ListedBuilds>> {
  const ids = await store.decksWithBuilds(userId, deckIds);
  const found = new Map<string, ListedBuilds>();
  const starts = Array.from(
    { length: Math.ceil(ids.length / DECKS_AT_ONCE) },
    (_, index) => index * DECKS_AT_ONCE
  );
  await forEachSequential(starts, async (start) => {
    const decks = await store.readWhole(
      userId,
      ids.slice(start, start + DECKS_AT_ONCE)
    );
    for (const { deckId, main, builds } of decks) {
      const { format, cards } = main;
      found.set(
        deckId,
        listedBuildsOf({
          main: { format, cards: cards.map(buildCardOf) },
          builds,
        })
      );
    }
  });
  return found;
}
