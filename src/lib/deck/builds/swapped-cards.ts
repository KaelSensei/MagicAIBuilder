/**
 * The cards a pasted swap list asks a build to hold (I-55 3.7): the main build's, with the swaps
 * made. What the list does not name stays, unlike in a pasted decklist.
 *
 * Deck building, pure. Not responsible for reading the text (`swap-list-parse.ts`) or for names no
 * card answers, which the caller refuses.
 *
 * @module deck/builds/swapped-cards
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { sameCard } from "@/lib/deck/deck-build";
import type { DecklistSection } from "@/lib/deck/decklist-headings";
import type { PreviewedList } from "@/lib/deck/import-corrections";
import type { DecklistLookup } from "@/lib/deck/import-lookup";
import type { DeckCard, DeckZone } from "@/lib/deck/types";
import type { BuildCard } from "./build-rows";
import { mainLines } from "./build-view";
import type { SwapLine } from "./swap-list-parse";
import { cardInSlot, cardInZone, lineReader } from "./wanted-list";

const slotAt = (place: DecklistSection): CommandSlot | null =>
  place === "commander" || place === "partner" || place === "companion"
    ? place
    : null;

const zoneAt = (place: DecklistSection): DeckZone =>
  place === "sideboard" || place === "maybeboard" ? place : "main";

const bringsCard = ({ verb }: SwapLine): boolean => verb !== "out";

/** The cards of a swap list to look up: those that come to a place, in the list's order. */
export const listToLookUp = (swaps: readonly SwapLine[]): PreviewedList => ({
  commander: null,
  partner: null,
  companion: null,
  cards: swaps.filter(bringsCard).map(({ name, quantity, printing }) => ({
    name,
    quantity,
    ...(printing && { printing }),
  })),
});

/** The main build with the swaps made, or the lines it cannot follow. */
export type SwappedCards =
  | { readonly kind: "swapped"; readonly cards: readonly BuildCard[] }
  | { readonly kind: "swaps-do-not-fit"; readonly lines: readonly string[] };

/** A deck's cards while they are swapped. */
class CardsInPlace {
  private readonly lines: Map<string, BuildCard>;
  private readonly slots: Map<CommandSlot, BuildCard>;

  constructor(main: readonly BuildCard[]) {
    this.lines = new Map(mainLines(main));
    this.slots = new Map(
      main.flatMap((card) => {
        const slot = commandSlotOf(card);
        return slot ? [[slot, card]] : [];
      })
    );
  }

  /** @returns whether that many copies were there to take */
  take({ name, quantity, place }: SwapLine): boolean {
    const slot = slotAt(place);
    if (slot) {
      const isThere = sameCard(this.slots.get(slot)?.name ?? null, name);
      return isThere && quantity === 1 && this.slots.delete(slot);
    }
    const key = lineKey(name, zoneAt(place));
    const held = this.lines.get(key);
    if (!held || held.quantity < quantity) return false;
    if (held.quantity === quantity) return this.lines.delete(key);
    this.lines.set(key, { ...held, quantity: held.quantity - quantity });
    return true;
  }

  /** @returns whether there was room: a slot holds one card */
  give(card: DeckCard, quantity: number, place: DecklistSection): boolean {
    const slot = slotAt(place);
    if (slot) {
      if (quantity !== 1 || this.slots.has(slot)) return false;
      this.slots.set(slot, cardInSlot(card, slot));
      return true;
    }
    const zone = zoneAt(place);
    const key = lineKey(card.name, zone);
    const held = this.lines.get(key);
    this.lines.set(
      key,
      held
        ? { ...held, quantity: held.quantity + quantity }
        : cardInZone({ ...card, quantity, zone })
    );
    return true;
  }

  all(): readonly BuildCard[] {
    return [...this.slots.values(), ...this.lines.values()];
  }
}

/**
 * Makes the swaps: everything out first, so that a card may take the place of another whatever the
 * order of the lines.
 *
 * @param main - the deck's rows now
 * @param swaps - the lines of the list
 * @param found - {@link listToLookUp} of them, each card named as Scryfall names it, and the cards
 *   found for it, every one of them
 */
export function swappedCards(
  main: readonly BuildCard[],
  swaps: readonly SwapLine[],
  {
    list,
    lookup,
  }: { readonly list: PreviewedList; readonly lookup: DecklistLookup }
): SwappedCards {
  const cards = new CardsInPlace(main);
  const cardOfLine = lineReader(main, lookup);
  const refused = new Set(
    swaps.filter((swap) => swap.verb !== "in" && !cards.take(swap))
  );
  swaps.filter(bringsCard).forEach((swap, index) => {
    if (refused.has(swap)) return;
    const place = swap.to ?? swap.place;
    const card = cardOfLine(list.cards[index] ?? swap, zoneAt(swap.place));
    if (!card || !cards.give(card, swap.quantity, place)) refused.add(swap);
  });
  return refused.size > 0
    ? {
        kind: "swaps-do-not-fit",
        lines: swaps.flatMap((swap) => (refused.has(swap) ? [swap.text] : [])),
      }
    : { kind: "swapped", cards: cards.all() };
}
