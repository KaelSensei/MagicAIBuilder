/**
 * A printing a player pinned for a card (I-57 slice 11, requirement 5.2): it goes before their
 * printing rule in every deck.
 *
 * Deck building, pure and safe in the browser. A pin belongs to an Oracle card, which keeps its
 * identity through every printing, language and face; a card added to a deck is known by its English
 * name alone, so the pin keeps that name and is found by it.
 *
 * @module printing/printing-pin
 */
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { wholeNameOf } from "@/lib/scryfall/reversible";

/** Most pins one account holds: Scryfall describes them all in four requests of 75. */
export const MAX_PRINTING_PINS = 300;

/** What a card added to a deck needs of a pin. */
export interface PinnedCard {
  /** Scryfall's whole English name of the card: `Front // Back` for one with two. */
  readonly cardName: string;
  /** The printing pinned. */
  readonly scryfallId: string;
}

/** A pin, with what still names its printing once Scryfall no longer has it. */
export interface StoredPin extends PinnedCard {
  readonly setCode: string;
  readonly collectorNumber: string;
}

/** Why a pinned printing cannot be shown or used now. `gone` ones leave their card to the rule. */
export type PinState = "served" | "gone" | "unknown";

/** A pin as Settings lists it. */
export interface ListedPin extends StoredPin {
  /** Empty without Scryfall's answer. */
  readonly imageUri: string;
  readonly setName: string;
  readonly state: PinState;
}

/** What `GET /api/user/printing-pins` answers, by card name. */
export interface PrintingPinsAnswer {
  readonly pins: readonly ListedPin[];
}

/**
 * Finds the pin of a card named as decks and decklists name it: whole, or by its front alone. The
 * card of that whole name goes first, and a back never counts, as in `resolve-printings.ts`.
 */
export function pinFinder(
  pins: readonly PinnedCard[]
): (name: string) => PinnedCard | undefined {
  const byName = new Map<string, PinnedCard>();
  for (const pin of pins) {
    const [front = pin.cardName] = pin.cardName.split(" // ");
    byName.set(normalizeImportedName(front), pin);
  }
  for (const pin of pins) byName.set(normalizeImportedName(pin.cardName), pin);
  return (name) => byName.get(normalizeImportedName(wholeNameOf(name)));
}
