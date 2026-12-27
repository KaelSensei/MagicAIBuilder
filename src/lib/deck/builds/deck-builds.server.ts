/**
 * The deck builds wired to PostgreSQL and Scryfall.
 *
 * Deck building, composition root for the server. The routes under
 * `src/app/api/decks/[id]/builds` import from here and nothing from the adapters.
 *
 * @module deck/builds/deck-builds.server
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { lookUpPastedList } from "@/lib/deck/import-printed-names";
import { toScryfallLang } from "@/lib/scryfall/localized";
import type { DeckBuildPorts } from "./deck-build-use-cases";
import { prismaDeckBuildStore } from "./prisma-deck-build-store";

/** What the build routes run on. */
export const deckBuildPorts: DeckBuildPorts = {
  store: prismaDeckBuildStore(prisma),
  lookUpList: (list, locale) => lookUpPastedList(list, toScryfallLang(locale)),
};
