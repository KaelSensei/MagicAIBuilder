/**
 * The swap kit of a deck: the cards to carry beside its main build to play the builds the player
 * chose, one after the other (I-55 7.4, 8.3).
 *
 * Deck building, pure.
 *
 * @module deck/builds/swap-kit
 */
import {
  commandSlotOf,
  type CommandSlot,
} from "@/lib/deck/bulk-edit-command-zone";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import type { BuildCard } from "./build-rows";
import { copiesNeeded } from "./copies-needed";
import { carried, seatRank } from "./swap-sheet";

/** A build the player may play, with every row it holds (`rowsInBuild`). */
export interface KitBuild {
  /** Unique in the deck. */
  readonly name: string;
  readonly cards: readonly BuildCard[];
  readonly assembledSeparately: boolean;
}

/** A card to carry. */
export interface KitCard {
  readonly card: BuildCard;
  /** Copies to carry beside those of the main build. */
  readonly quantity: number;
  /** The builds that need some of them, in the player's order. */
  readonly builds: readonly string[];
  /** The command-zone slot a build gives it; null when none does. */
  readonly slot: CommandSlot | null;
  /** The main build holds the card in another printing. */
  readonly isOtherPrinting: boolean;
}

function copiesByPrinting(
  cards: readonly BuildCard[]
): ReadonlyMap<string, number> {
  const copies = new Map<string, number>();
  for (const { scryfallId, quantity } of cards) {
    copies.set(scryfallId, (copies.get(scryfallId) ?? 0) + quantity);
  }
  return copies;
}

/** One row of each printing: the one that leads a build when there is one. */
function rowOfPrinting(
  cards: readonly BuildCard[]
): ReadonlyMap<string, BuildCard> {
  const rows = new Map<string, BuildCard>();
  for (const card of cards) {
    if (!rows.has(card.scryfallId) || commandSlotOf(card) !== null) {
      rows.set(card.scryfallId, card);
    }
  }
  return rows;
}

/**
 * The cards to carry: for each printing, the most copies any one of the builds needs beyond the
 * main build's own.
 *
 * @returns the command zone's cards first, then the others by name
 */
export function swapKit(
  main: readonly BuildCard[],
  builds: readonly KitBuild[]
): readonly KitCard[] {
  const box = carried(main);
  const inMain = copiesByPrinting(box);
  const namesInMain = new Set(
    box.map(({ name }) => normalizeImportedName(name))
  );
  const lists = builds
    // A build assembled separately is a deck of its own (8.2): nothing is swapped to play it.
    .filter(({ assembledSeparately }) => !assembledSeparately)
    .map((build) => {
      const cards = carried(build.cards);
      return {
        ...build,
        id: build.name,
        cards,
        copies: copiesByPrinting(cards),
      };
    });
  const needed = copiesNeeded(inMain, lists);
  return [...rowOfPrinting(lists.flatMap(({ cards }) => cards))]
    .flatMap(([printing, card]): readonly KitCard[] => {
      const held = inMain.get(printing) ?? 0;
      const quantity = (needed.get(printing)?.quantity ?? 0) - held;
      if (quantity <= 0) return [];
      return [
        {
          card,
          quantity,
          builds: lists.flatMap(({ name, copies }) =>
            (copies.get(printing) ?? 0) > held ? [name] : []
          ),
          slot: commandSlotOf(card),
          isOtherPrinting:
            held === 0 && namesInMain.has(normalizeImportedName(card.name)),
        },
      ];
    })
    .toSorted(
      (left, right) =>
        seatRank(left.slot) - seatRank(right.slot) ||
        compareCodeUnits(left.card.name, right.card.name)
    );
}
