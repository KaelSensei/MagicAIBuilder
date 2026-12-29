/**
 * The list a playtest of a build plays, as the server stores it (I-55 7.6).
 *
 * Deck building, application, on the `DeckBuildStore` port. It is the list of the build's own
 * screen (`buildView`): a change held for review leaves the main build's cards in place.
 *
 * @module deck/builds/played-build-list
 */
import type { PlayedBuildList } from "@/lib/deck/snapshot-of-saved-deck";
import { buildCardOf } from "./build-rows";
import { buildView, cardsOfView } from "./build-view";
import type { DeckBuildStore, PlayerBuild } from "./deck-build-store";

/** @returns the build as stored now, every zone included; null when the player has no such build */
export async function playedBuildList(
  asked: PlayerBuild,
  store: Pick<DeckBuildStore, "find">
): Promise<PlayedBuildList | null> {
  const found = await store.find(asked);
  if (found === null) return null;
  const { main, changes, summary } = found;
  const { id, name } = summary;
  return {
    deckId: asked.deckId,
    build: { id, name },
    cards: cardsOfView(
      buildView({ main: main.cards.map(buildCardOf), changes })
    ),
  };
}
