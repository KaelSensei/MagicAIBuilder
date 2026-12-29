/**
 * Printings in memory: the fake of `WantedPrintings`.
 *
 * @module collection/wanted/testing/in-memory-printings
 */
import { printingOfCard } from "@/lib/collection/wanted/printing-of-card";
import type { WantedPrintings } from "@/lib/collection/wanted/wanted-printings";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The day the fake read its prices. */
export const PRICED_AT = new Date("2026-12-27T08:00:00.000Z");

/** @returns a catalogue that has these cards, and no answer for the ids of `unanswered` */
export function inMemoryPrintings(
  cards: readonly ScryfallCard[],
  unanswered: readonly string[] = []
): WantedPrintings {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return {
    read: async (asked) => (id) => {
      if (!asked.includes(id)) throw new Error(`${id} was not asked for`);
      if (unanswered.includes(id)) return { facts: { state: "unknown" } };
      const card = byId.get(id);
      return card
        ? printingOfCard(card, PRICED_AT)
        : { facts: { state: "gone" } };
    },
  };
}
