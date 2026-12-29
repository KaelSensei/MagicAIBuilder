/**
 * The commander of a plan, asked of Scryfall by its Oracle id (I-113 slice 2).
 *
 * Deck building context, server adapter of `project-commanders.ts`. One request a plan:
 * `/cards/collection` takes an `oracle_id` and answers one printing of the card, or lists the id as
 * not found (https://api.scryfall.com/cards/collection, tried on 2026-12-29).
 *
 * @module deck/projects/scryfall-project-commanders
 */
import "server-only";
import { getCardCollection } from "@/lib/scryfall/client";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { logScryfallLookupFailure } from "@/lib/scryfall/log-lookup-failure";
import { commanderReadOf, type ProjectCommanders } from "./project-commanders";

export const scryfallProjectCommanders: ProjectCommanders = {
  async read(oracleId) {
    try {
      const answer = await getCardCollection([{ oracle_id: oracleId }]);
      const card = answer.data.find(isScryfallCard);
      return card ? commanderReadOf(card) : { state: "gone" };
    } catch (error) {
      logScryfallLookupFailure(error, "commander of a deck project", {
        blocked: "Scryfall is not asked for a planned commander for now",
        failed: "Scryfall did not answer for a planned commander",
      });
      return { state: "unknown" };
    }
  },
};
