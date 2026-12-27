/**
 * The printings the player's saved rule gives to a list about to join the open
 * deck (I-57 slice 5): the text and link imports and the AI deck wizard ask for
 * their whole list at once.
 *
 * @module components/deck/printings-for-open-deck
 */
import type { PrintingColumns } from "@/lib/deck/types";
import { useDeckStore } from "@/lib/deck/store";

/**
 * @param names - Scryfall's English names of the cards nobody named a printing for
 * @returns the printing of each card the rule decided; empty for a guest, for a
 *   player who saved no rule, and when the server or this code does not answer
 */
export async function printingsForOpenDeck(
  names: readonly string[]
): Promise<ReadonlyMap<string, PrintingColumns>> {
  try {
    // On demand: the builder's first load has no room for it.
    const { printingsByRule } =
      await import("@/lib/printing/ask-printing-rule");
    return await printingsByRule(useDeckStore.getState().activeDeckId, names);
  } catch {
    return new Map();
  }
}
