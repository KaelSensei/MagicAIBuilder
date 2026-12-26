/**
 * The comparison loader as the page and its API route use it: the published
 * catalogue, the shared card cache (24 hours) and Commander Spellbook's cached
 * lookup, each line kept ten minutes (I-106 slice 2).
 *
 * @module precon/line-comparison-read
 */
import "server-only";
import { cache } from "react";
import { platformCardsFromCache } from "@/lib/scryfall/platform-card-reader";
import { lookupDeckCombos } from "@/modules/combos/server";
import { makeLoadLineComparison } from "./line-comparison";
import { keptTenMinutes } from "./line-comparison-cache";
import { PUBLISHED_PRECONS } from "./published-precons";

const readLine = makeLoadLineComparison({
  catalogue: PUBLISHED_PRECONS,
  cards: platformCardsFromCache,
  combosOf: async (query) => {
    const found = await lookupDeckCombos(query);
    return found.status === "ok" ? found.combos : null;
  },
  now: () => new Date(),
});

/** One line of the published catalogue. A page and its metadata share one load. */
export const loadLineComparison = cache(
  keptTenMinutes(PUBLISHED_PRECONS, readLine)
);
