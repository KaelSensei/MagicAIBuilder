/**
 * The requests that save a Bulk Edit and undo the printings it changed.
 *
 * Deck building. It builds the one set of row changes the server applies in a single transaction;
 * the store (`store.ts`) sends it, and loads this module on demand, since the builder's first load
 * has no room for what only follows a Bulk Edit.
 *
 * @module deck/bulk-edit-request
 */
import type { DeckCardChanges } from "@/lib/db/deck-api";
import { printingsByRule } from "@/lib/printing/ask-printing-rule";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { BulkEdit, CardPrintingChange } from "./bulk-edit";
import { commandSlotIdsOf } from "./bulk-edit-command-zone";
import { addCardPayload, commandCardPayload } from "./store-factories";
import type {
  CommandZonePrinting,
  Deck,
  DeckCard,
  PrintingChoice,
} from "./types";
import { cardsFromZoneSource } from "./zone-source";

/** What the store knows and an edit does not. */
export interface CardAdditionRules {
  /** The deck edited: a guest's follows no printing rule. */
  readonly deckId: string;
  /** The row of a card in the printing it enters the deck in, flagged as `commandRow` does. */
  readonly rowToAdd: (
    card: ScryfallCard,
    choice: PrintingChoice
  ) => Promise<DeckCard>;
  /** The row of a card that takes a command slot, flagged from the lists the store holds. */
  readonly commandRow: (
    card: ScryfallCard,
    printing: CommandZonePrinting
  ) => DeckCard;
}

/**
 * The changes that save an edit.
 *
 * @param edit - the edit, resolved
 * @param rules - how the store turns a card into a row
 * @returns the changes; a new card takes the printing its line names, else the one the player's
 *   saved rule gives (I-57 slice 5), else an owned one when there is one; a command slot keeps the
 *   printing its name found instead of an owned one
 */
export async function bulkEditRequest(
  edit: BulkEdit,
  { deckId, rowToAdd, commandRow }: CardAdditionRules
): Promise<DeckCardChanges> {
  const zone = edit.commandZone;
  const seated = zone?.cards ?? [];
  const unnamed = [...seated, ...edit.additions].filter(
    ({ printing }) => !printing
  );
  const ruled =
    unnamed.length > 0
      ? await printingsByRule(
          deckId,
          unnamed.map(({ card }) => card.name)
        )
      : null;
  const additions = await Promise.all(
    edit.additions.map(async (addition) => ({
      ...(await rowToAdd(
        addition.card,
        addition.printing ??
          ruled?.byName.get(addition.card.name) ??
          "owned-first"
      )),
      quantity: addition.quantity,
      zone: addition.zone,
    }))
  );
  const commandRows = seated.map(({ card, slot, printing }) =>
    commandCardPayload(
      commandRow(card, printing ?? ruled?.byName.get(card.name) ?? "as-found"),
      slot
    )
  );
  return {
    removeCardIds: edit.removedCardIds,
    quantityChanges: edit.quantityChanges,
    printingChanges: edit.printingChanges.map(({ cardId, to }) => ({
      cardId,
      ...to,
    })),
    addCards: [...commandRows, ...additions.map(addCardPayload)],
    clearCommandSlots: zone?.clearedSlots ?? [],
    // The deck records the printing of each slot, which the rule may have changed.
    commandZone: zone
      ? { ...zone.patch, ...commandSlotIdsOf(commandRows) }
      : undefined,
  };
}

/**
 * The changes that give the rows of an edit the printings they had.
 *
 * @param deck - the deck as it is now
 * @param changes - the printings the edit changed
 * @returns the changes, or null when nothing is left to undo: a row removed since, or changed to
 *   yet another printing, stays as the player left it
 */
export function printingsUndoRequest(
  deck: Deck,
  changes: readonly CardPrintingChange[]
): DeckCardChanges | null {
  const rows = [
    deck.commander,
    deck.partner,
    deck.companion,
    ...cardsFromZoneSource(deck),
  ];
  const printingChanges = changes.flatMap(({ cardId, from, to }) =>
    rows.some((row) => row?.id === cardId && row.scryfallId === to.scryfallId)
      ? [{ cardId, ...from }]
      : []
  );
  if (printingChanges.length === 0) return null;
  return {
    removeCardIds: [],
    quantityChanges: [],
    printingChanges,
    addCards: [],
  };
}
