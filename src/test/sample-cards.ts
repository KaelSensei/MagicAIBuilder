/**
 * Cards for the sample decks' lists, made from the committed lists themselves.
 *
 * Part of the shared test kit. Id, name and copies are the list's; the rest is
 * a stand-in: only the commander and the basic lands have their real type, and
 * no card has its text, cost or price. Enough to prove which cards a deck
 * holds, never what they do.
 *
 * @module test/sample-cards
 */
import { BASIC_LAND_FOR } from "@/lib/deck/basic-land-names";
import type { SealedList } from "@/lib/precon/foundations-commander/sealed-list";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";

const BASIC_LANDS: ReadonlySet<string> = new Set(Object.values(BASIC_LAND_FOR));

/**
 * @param list - a committed sealed list
 * @returns one card per printing of the list, the commander first
 */
export function sampleCards(list: SealedList): readonly ScryfallCard[] {
  const [commanderId, , commanderName] = list.commander;
  return [
    aScryfallCard({
      id: commanderId,
      name: commanderName,
      type_line: "Legendary Creature",
      color_identity: [],
    }),
    ...list.main.map(([id, , name]) =>
      aScryfallCard({
        id,
        name,
        type_line: BASIC_LANDS.has(name) ? `Basic Land — ${name}` : "Artifact",
        color_identity: [],
      })
    ),
  ];
}
