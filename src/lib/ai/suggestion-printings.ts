/**
 * The printing that adding each suggested card to the open deck gives (I-57 slice 7): the player's
 * pin or rule, else a printing they own, else the usual one.
 *
 * AI copilot, browser only, loaded with the suggestions panel. It asks what an added card asks
 * (`ask-printing-rule.ts`, `owned-printing-choice.ts`), so the price shown is that of the card the
 * player gets. One request to our server and at most one to Scryfall, whatever the number of cards.
 *
 * @module ai/suggestion-printings
 */
import { fetchCardsByIdInBatches } from "@/lib/deck/batch-fetch";
import type { OwnedPrintingChoice } from "@/lib/deck/owned-printing-choice";
import { printingsByRule } from "@/lib/printing/ask-printing-rule";
import { priceUsdOf } from "@/lib/scryfall/price";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { ChosenPrinting, PricedCard } from "./suggestion-pricing";

/** A suggested card, and what the player's collection says of it. */
export interface CardToPrice extends PricedCard {
  readonly owned: OwnedPrintingChoice;
}

/** Owned printings by id; none when Scryfall does not answer, as when a card is added. */
async function readPrintings(
  ids: readonly string[]
): Promise<ReadonlyMap<string, ScryfallCard>> {
  try {
    const cards = await fetchCardsByIdInBatches(ids);
    return new Map(cards.map((card) => [card.id, card]));
  } catch {
    return new Map();
  }
}

/**
 * Never rejects: a card nothing decides keeps the price of its usual printing.
 *
 * @param deckId - the open deck; null when there is none
 * @param cards - the cards found, each once
 * @returns the printing of every card, by its name
 */
export async function printingsOfSuggestions(
  deckId: string | null,
  cards: readonly CardToPrice[]
): Promise<ReadonlyMap<string, ChosenPrinting>> {
  const { byName } = await printingsByRule(
    deckId,
    cards.map(({ name }) => name)
  );
  const ownedPrintings = await readPrintings(
    cards.flatMap(({ name, owned }) =>
      owned.otherId === null || byName.has(name) ? [] : [owned.otherId]
    )
  );
  const chosenFor = ({ name, price, owned }: CardToPrice): ChosenPrinting => {
    const ruled = byName.get(name);
    if (ruled) return { price: ruled.price, source: ruled.printingSource };
    const other = owned.otherId && ownedPrintings.get(owned.otherId);
    if (other) return { price: priceUsdOf(other), source: "owned" };
    return { price, source: owned.isOwned ? "owned" : "legacy" };
  };
  return new Map(cards.map((card) => [card.name, chosenFor(card)]));
}
