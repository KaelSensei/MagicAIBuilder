/**
 * The swap kit as text and as CSV (I-55 7.4).
 */
import { expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf } from "./build-rows";
import type { KitCard } from "./swap-kit";
import { swapKitCsv, swapKitText } from "./swap-kit-text";

const kitCard = (
  name: string,
  quantity: number,
  builds: readonly string[]
): KitCard => ({
  card: buildCardOf(newDeckCard(name, { scryfallId: `id-${name}` })),
  quantity,
  builds,
  slot: null,
  isOtherPrinting: false,
});

const KIT = [
  kitCard("Fire // Ice", 1, ["Table B2"]),
  kitCard("+2 Mace", 2, ["=Budget", 'The "big" one']),
];

it("writes the text as a decklist that any importer reads", () => {
  expect(swapKitText(KIT)).toBe("1 Fire // Ice\n2 +2 Mace");
});

it("writes a CSV that Excel recognises, where no cell runs as a formula", () => {
  expect(swapKitCsv(KIT).split("\n")).toEqual([
    "\uFEFFName,Quantity,Builds,Scryfall ID",
    '"Fire // Ice",1,"Table B2","id-Fire // Ice"',
    `"'+2 Mace",2,"'=Budget; The ""big"" one","id-+2 Mace"`,
  ]);
});
