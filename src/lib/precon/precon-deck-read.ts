/**
 * The precon loader as the deck page uses it: the published catalogue and the
 * shared card cache (24 hours), each deck kept ten minutes (I-17 slice 2).
 *
 * @module precon/precon-deck-read
 */
import "server-only";
import { cache } from "react";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { readKeptTenMinutes } from "./kept-read";
import {
  latestPrecon,
  makeLoadPreconDeck,
  type PreconDeck,
} from "./precon-deck";
import { PUBLISHED_PRECONS } from "./published-precons";

const readDeck = makeLoadPreconDeck(PUBLISHED_PRECONS, platformCardsFromCache);

/** One published precon, or `null`. A page and its metadata share one load. */
export const loadPreconDeck = cache(
  async (id: string): Promise<PreconDeck | null> => {
    const precon = latestPrecon(PUBLISHED_PRECONS, id);
    // An address that names no deck never reaches the cache.
    if (precon === null) return null;
    return readKeptTenMinutes({
      key: ["precon-deck", `${id}@${precon.version}`],
      read: () => readDeck(id),
      isComplete: (deck) => deck === null || deck.unreadCount === 0,
    });
  }
);
