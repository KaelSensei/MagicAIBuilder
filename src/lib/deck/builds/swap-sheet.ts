/**
 * A swap sheet: what to take out of the deck box and put in to turn one list of a deck into
 * another, with the cards in hand (I-55 7.4, 7.5).
 *
 * Deck building, pure. It adds no comparison of its own: `differenceBetween` compares the two
 * lists.
 *
 * @module deck/builds/swap-sheet
 */
import { COMMAND_SLOTS } from "@/lib/deck/bulk-edit-command-zone";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import {
  differenceBetween,
  LIST_PLACES,
  type ListDifference,
  type ListPlace,
} from "./build-difference";
import type { BuildCard } from "./build-rows";
import { swapOf, type Swap } from "./swap-list";

/** One line of a sheet. */
export interface SheetLine extends Swap {
  /** The same card goes the other way in another printing. */
  readonly isOtherPrinting: boolean;
}

/** What to do to go from one list to another. */
export interface SwapSheet {
  /** For the text and the CSV of the swap list. */
  readonly difference: ListDifference;
  /** The command zone's cards first, then the others by name. */
  readonly lines: readonly SheetLine[];
}

/** The rows a player has with them: a card they only consider is not in the deck box. */
export const carried = (cards: readonly BuildCard[]): readonly BuildCard[] =>
  cards.filter(({ zone }) => zone !== "maybeboard");

/** The rows of each printing, in the order they come. */
function byPrinting(
  cards: readonly BuildCard[]
): ReadonlyMap<string, readonly BuildCard[]> {
  const rows = new Map<string, readonly BuildCard[]>();
  for (const card of cards) {
    rows.set(card.scryfallId, [...(rows.get(card.scryfallId) ?? []), card]);
  }
  return rows;
}

/**
 * Compares the lists one printing at a time, as the copies are counted (8.1): two printings are two
 * cards in the hand, so one goes out and the other comes in. The kit then holds every card that a
 * sheet puts in.
 *
 * @returns what to take out, move and put in
 */
export function swapSheet(
  from: readonly BuildCard[],
  to: readonly BuildCard[]
): SwapSheet {
  const [before, after] = [from, to].map((cards) => byPrinting(carried(cards)));
  const printings = new Set([...before.keys(), ...after.keys()]);
  const rows = [...printings]
    .flatMap(
      (printing) =>
        differenceBetween(before.get(printing) ?? [], after.get(printing) ?? [])
          .rows
    )
    .toSorted((left, right) => compareCodeUnits(left.name, right.name));
  const swaps = rows.flatMap(swapOf);
  const namesOf = (verb: Swap["verb"]) =>
    new Set(
      swaps.flatMap((swap) =>
        swap.verb === verb ? [normalizeImportedName(swap.name)] : []
      )
    );
  const [out, put] = [namesOf("OUT"), namesOf("IN")];
  const lines = swaps
    .map((swap) => {
      const name = normalizeImportedName(swap.name);
      return {
        ...swap,
        // Copies of one printing that only change place are a move, so these are two printings.
        isOtherPrinting: out.has(name) && put.has(name),
      };
    })
    .toSorted(inSheetOrder);
  return { difference: { slots: [], rows }, lines };
}

const VERBS = ["OUT", "MOVE", "IN"] as const satisfies readonly Swap["verb"][];

/** The place of a card in the order of the command zone; past its last slot for any other place. */
export const seatRank = (place: ListPlace | null): number => {
  const seat = COMMAND_SLOTS.findIndex((slot) => slot === place);
  return seat < 0 ? COMMAND_SLOTS.length : seat;
};

const swapRank = ({ place, to }: Swap): number =>
  Math.min(seatRank(place), seatRank(to));

const inSheetOrder = (left: Swap, right: Swap): number =>
  swapRank(left) - swapRank(right) ||
  compareCodeUnits(left.name, right.name) ||
  VERBS.indexOf(left.verb) - VERBS.indexOf(right.verb) ||
  LIST_PLACES.indexOf(left.place) - LIST_PLACES.indexOf(right.place);
