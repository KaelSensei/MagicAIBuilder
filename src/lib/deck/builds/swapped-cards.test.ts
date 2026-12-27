/**
 * The swaps of a pasted list, made on the main build (I-55 3.7): whose printing a card keeps, and
 * what has no room. The creation from a text is in `builds-handler.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { aScryfallCard } from "@/test/builders/scryfall";
import { buildCardOf } from "./build-rows";
import { parseSwapList } from "./swap-list-parse";
import { listToLookUp, swappedCards } from "./swapped-cards";

const card = (name: string, over: Partial<NewDeckCard> = {}) =>
  buildCardOf(newDeckCard(name, over));
const LEADER = card("Atraxa", { isCommander: true, category: "commander" });

/** The build the text asks for, every card of it known to Scryfall. */
function swapped(main: ReturnType<typeof card>[], text: string) {
  const swaps = parseSwapList(text)?.swaps ?? [];
  const list = listToLookUp(swaps);
  return swappedCards(main, swaps, {
    list,
    lookup: {
      cards: list.cards.map(({ name }) =>
        aScryfallCard({ id: `new-${name}`, name })
      ),
      printings: new Map(),
      missingNames: [],
      fallbacks: [],
    },
  });
}

describe("swappedCards", () => {
  it("moves the printing of the zone the card leaves", () => {
    const main = [
      card("Opt", { scryfallId: "in-the-deck" }),
      card("Opt", { zone: "sideboard", scryfallId: "in-the-sideboard" }),
    ];

    expect(swapped(main, "Sideboard\nMOVE 1 Opt > Considering")).toMatchObject({
      cards: [
        { zone: "main", scryfallId: "in-the-deck" },
        { zone: "maybeboard", scryfallId: "in-the-sideboard" },
      ],
    });
  });

  it.each(["OUT 2 Atraxa", "IN 1 Najeela", "IN 2 Najeela"])(
    "has room for one card in the commander's slot: %s",
    (line) => {
      expect(swapped([LEADER], `Commander\n${line}`)).toEqual({
        kind: "swaps-do-not-fit",
        lines: [line],
      });
    }
  );

  it("does not put two copies in an empty slot", () => {
    expect(swapped([], "Commander\nIN 2 Najeela")).toMatchObject({
      lines: ["IN 2 Najeela"],
    });
  });
});
