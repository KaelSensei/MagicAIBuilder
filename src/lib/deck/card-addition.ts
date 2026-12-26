/**
 * What adding copies of a card to a deck does, decided before anything is written.
 *
 * Deck-building context, pure policy. The deck store reads the room its deck has left, asks
 * `planCardAddition`, then writes the copies it answers.
 * Not responsible for: the copy limit itself (`multiples.ts`), the copies the deck already holds
 * (`counted-copies.ts`), or any write (`store.ts`).
 *
 * @module deck/card-addition
 */
import type { DeckFormat } from "./formats";
import { copiesWithinLimit } from "./multiples";

/**
 * An add the deck does not take, so nothing is written.
 *
 * - `at-copy-limit`: the deck already holds every copy the format allows across the zones the
 *   limit counts (CR 100.2a, CR 903.5b); `format` names that format.
 * - `basic-land-held`: the zone already holds this basic land, and the add states no number of
 *   copies (a single click).
 */
export type CardAdditionRefusal =
  | { readonly kind: "at-copy-limit"; readonly format: DeckFormat }
  | { readonly kind: "basic-land-held" };

/**
 * An add the deck takes, in full or in part.
 *
 * - `added`: every copy asked for joined the deck.
 * - `partly-added`: the format's copy limit left room for `copies` of the `requested` ones
 *   (CR 100.2a, CR 903.5b); `format` names that format.
 */
type CardAdditionSuccess =
  | { readonly kind: "added" }
  | {
      readonly kind: "partly-added";
      readonly copies: number;
      readonly requested: number;
      readonly format: DeckFormat;
    };

/**
 * What adding a card to the open deck did, so the caller can say why copies are missing.
 *
 * - `not-saved`: the save failed. The store has put the deck back and told the player.
 * - `no-open-deck`: no deck is open.
 */
export type CardAdditionResult =
  | CardAdditionSuccess
  | CardAdditionRefusal
  | { readonly kind: "not-saved" }
  | { readonly kind: "no-open-deck" };

/** The add asked for, and what the deck says about it. */
export interface CardAdditionRequest {
  /** The copies the caller states, as a decklist line does; undefined for a single click. */
  readonly requested: number | undefined;
  /** The copies the format's limit still allows; zero or less when the deck is full. */
  readonly room: number;
  /** The deck's format, which the refusal names. */
  readonly format: DeckFormat;
  /** Whether the card is a basic land and the add lands on a row the deck already holds. */
  readonly raisesBasicLand: boolean;
}

/** The copies to write, or why there is nothing to write. */
export type CardAdditionPlan =
  | CardAdditionRefusal
  | {
      readonly kind: "write";
      readonly copies: number;
      /** What the caller hears once the copies are written. */
      readonly result: CardAdditionSuccess;
    };

/**
 * Decides how many copies an add writes.
 *
 * A single click on a basic land the deck already holds stays refused: its number is set on the
 * row, and a search result that raised it would change a mana base by accident. The caller tells
 * the player where to set it (`useRefusedAddNotice`), since the press looks lost. An add that
 * states its number, as an import does, always counts (CR 903.5b and CR 100.2a exempt basic lands).
 *
 * @param request - The copies asked for and the deck's room, format and held basic land
 * @returns The copies to write, from 1 to the room, or the refusal to report
 */
export function planCardAddition({
  requested,
  room,
  format,
  raisesBasicLand,
}: CardAdditionRequest): CardAdditionPlan {
  if (room < 1) return { kind: "at-copy-limit", format };
  if (raisesBasicLand && requested === undefined) {
    return { kind: "basic-land-held" };
  }
  const copies = copiesWithinLimit(requested, room);
  const result: CardAdditionSuccess =
    requested !== undefined && copies < requested
      ? { kind: "partly-added", copies, requested, format }
      : { kind: "added" };
  return { kind: "write", copies, result };
}
