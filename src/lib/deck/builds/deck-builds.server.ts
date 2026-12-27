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
import { printingColumns } from "@/lib/deck/store-card-faces";
import { logger } from "@/lib/logger";
import {
  decideOwnPrintings,
  readOwnPrintings,
} from "@/lib/printing/printings-for-player";
import { toScryfallLang } from "@/lib/scryfall/localized";
import type { DeckBuildPorts } from "./deck-build-use-cases";
import { prismaDeckBuildStore } from "./prisma-deck-build-store";

/** What the build routes run on. */
export const deckBuildPorts: DeckBuildPorts = {
  store: prismaDeckBuildStore(prisma),
  lookUpList: (list, locale) => lookUpPastedList(list, toScryfallLang(locale)),
  printingsByRule: async ({ userId, deckId }, names) => {
    try {
      const decisions = await decideOwnPrintings(
        userId,
        names,
        await readOwnPrintings({ userId, deckId })
      );
      return new Map(
        [...decisions].flatMap(([name, decision]) =>
          decision.kind === "chosen"
            ? [[name, printingColumns(decision.printing, decision.source)]]
            : []
        )
      );
    } catch (error) {
      // The build is worth more than its printings: each card keeps the one found.
      logger.warn("The printing rule was not followed", "deck-builds", error);
      return new Map();
    }
  },
};
