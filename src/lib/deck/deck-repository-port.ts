/**
 * The deck repository port: how the deck-building context writes a deck's
 * card rows, and its theme, under the deck's optimistic lock.
 *
 * Every write runs as one unit of work: the change and the move of
 * `Deck.version` (and `updatedAt`) are stored together or not at all. A
 * writer may name the version it last read (`expectedVersion`); when another
 * write landed in between, nothing is stored and the result is `stale`
 * (docs/architecture/target-structure.md, "Optimistic lock").
 *
 * Implementations: `prismaDeckRepository` in `lib/deck/deck-repository.ts`
 * (PostgreSQL) and `inMemoryDeckRepository` in
 * `lib/deck/testing/in-memory-deck-repository.ts` (tests). Both pass the
 * contract suite in `lib/deck/testing/deck-repository-contract.ts`.
 * This file holds types only, no framework or database import, so it moves to
 * `modules/deck-building/application/ports.ts` unchanged.
 *
 * Not responsible for: who may write (the route checks the owner first) and
 * whether the deck is legal (ADR 0009: legality never blocks an edit).
 *
 * @module deck/deck-repository-port
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import type { DeckTheme } from "@/lib/deck/theme-match";
import type { CommanderPairingType } from "@/lib/deck/types";

/**
 * The deck a write targets, and the version its writer last read.
 *
 * `expectedVersion` absent means "do not check": the write proceeds and still
 * moves the version. That keeps clients that predate the lock working.
 */
export interface DeckWriteTarget {
  readonly deckId: string;
  readonly expectedVersion?: number;
}

/**
 * The columns of a card row to add. Defaults (empty mana cost, one copy, main
 * deck…) are already applied by the request parser; the repository writes the
 * values as given.
 */
export interface NewDeckCard {
  readonly scryfallId: string;
  readonly name: string;
  readonly manaCost: string;
  readonly cmc: number;
  readonly typeLine: string;
  readonly oracleText: string;
  readonly power: string | null;
  readonly toughness: string | null;
  readonly colorIdentity: readonly string[];
  readonly isGameChanger: boolean;
  readonly isBanned: boolean;
  readonly price: number | null;
  /** Scryfall's euros for the same printing, never converted; null when none is known (I-96). */
  readonly priceEur: number | null;
  readonly imageUri: string;
  readonly artCropUri: string;
  readonly category: string;
  readonly quantity: number;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly zone: string;
  /** Why the row holds its printing: a `PrintingSource`, as the request parser checked it. */
  readonly printingSource: string;
  /** The private note of a row that comes back after a removal; absent or `null` for none. */
  readonly notes?: string | null;
}

/** A card row as stored: its database id, its deck and its private note. */
export interface StoredDeckCard extends NewDeckCard {
  readonly id: string;
  readonly deckId: string;
  readonly notes: string | null;
}

/**
 * The columns one card edit may change. An absent key keeps the stored value;
 * `notes: null` clears the note, and `price: null` or `priceEur: null` records
 * that the row's printing has no known price in that currency.
 */
export type DeckCardEdit = Partial<
  Pick<
    StoredDeckCard,
    | "category"
    | "zone"
    | "quantity"
    | "scryfallId"
    | "imageUri"
    | "artCropUri"
    | "price"
    | "priceEur"
    | "printingSource"
    | "notes"
  >
>;

/**
 * The deck fields that record the command zone. An absent key keeps the
 * stored value; `null` empties a slot. `commanderName` is denormalised so
 * community discovery can match the commander slug in SQL.
 */
export interface CommandZoneFields {
  readonly commanderId?: string | null;
  readonly commanderName?: string | null;
  readonly partnerId?: string | null;
  readonly companionId?: string | null;
  readonly pairingType?: CommanderPairingType;
}

/**
 * One change of the command zone: the rows that leave, the rows that enter
 * and the fields that record the result, stored together or not at all.
 *
 * Slots are cleared by role (`isCommander`, `isPartner`, the `companion`
 * category) rather than by row id: the browser knows a hand-picked commander
 * only by its printing, and earlier picks can have left more than one row.
 * `removeCardIds` names main-deck rows that leave with the change, such as
 * the row of a card promoted to commander.
 */
export interface CommandZoneWrite {
  readonly removeCardIds: readonly string[];
  readonly clearSlots: readonly CommandSlot[];
  readonly addCards: readonly NewDeckCard[];
  readonly fields: CommandZoneFields;
}

/** One row's new number of copies. */
export interface DeckCardResize {
  readonly cardId: string;
  readonly quantity: number;
}

/** One row's new printing: every column its printing decides, written together. */
export interface DeckCardReprint extends Pick<
  StoredDeckCard,
  | "scryfallId"
  | "imageUri"
  | "artCropUri"
  | "price"
  | "priceEur"
  | "printingSource"
> {
  readonly cardId: string;
}

/**
 * One bulk edit: the player rewrote the deck as text, and the editor turned
 * the text into rows that leave, rows whose copies or printing change, rows
 * that enter and the command zone the text names. Stored together or not at
 * all. `fields` is empty when the text leaves the command zone as it was; the
 * new printing of a command-zone row is recorded on the deck without it.
 */
export interface BulkEditWrite extends CommandZoneWrite {
  readonly quantityChanges: readonly DeckCardResize[];
  readonly printingChanges: readonly DeckCardReprint[];
}

/** A write that was stored: what it produced, and the deck's version after it. */
export interface SavedDeckWrite<Value> {
  readonly kind: "saved";
  readonly value: Value;
  readonly version: number;
}

/**
 * The outcome of one versioned deck write.
 *
 * - `saved`: the card change and the version move are stored.
 * - `stale`: `expectedVersion` was not the stored version; nothing is stored.
 * - `not-found`: no deck has this id (deleted since the caller checked);
 *   nothing is stored.
 *
 * A failure of the store itself (lost connection, a card id the deck does not
 * hold) is not an outcome: the method rejects, and nothing is stored either.
 * `applyBulkEdit` is the exception for a missing row, see there.
 */
export type DeckWriteResult<Value> =
  | SavedDeckWrite<Value>
  | { readonly kind: "stale" }
  | { readonly kind: "not-found" };

/**
 * Writes a deck's card rows and its theme, one unit of work per call.
 *
 * Each method moves the deck's version by exactly one when it saves, and
 * refreshes the deck's `updatedAt`, which orders the deck lists and dates the
 * deck in the sitemap. Card ids are scoped to `target.deckId`: a card of
 * another deck is treated as missing.
 */
export interface DeckRepository {
  /** Adds one card row. `value` is the stored row. */
  readonly addCard: (
    target: DeckWriteTarget,
    card: NewDeckCard
  ) => Promise<DeckWriteResult<StoredDeckCard>>;
  /**
   * Changes the given columns of one card row. `value` is the stored row.
   * Rejects when the deck holds no card `cardId`.
   */
  readonly editCard: (
    target: DeckWriteTarget,
    cardId: string,
    edit: DeckCardEdit
  ) => Promise<DeckWriteResult<StoredDeckCard>>;
  /**
   * Removes one card row. `value` is the removed row.
   * Rejects when the deck holds no card `cardId`.
   */
  readonly removeCard: (
    target: DeckWriteTarget,
    cardId: string
  ) => Promise<DeckWriteResult<StoredDeckCard>>;
  /** Removes every card row of the deck. `value` is how many were removed. */
  readonly removeAllCards: (
    target: DeckWriteTarget
  ) => Promise<DeckWriteResult<number>>;
  /**
   * Changes the command zone: removes `removeCardIds` and the rows of
   * `clearSlots`, adds `addCards` and writes `fields`, all in one unit of
   * work. `value` is the added rows, in the order they were given.
   * Rejects when the deck holds no row for one of `removeCardIds`.
   */
  readonly writeCommandZone: (
    target: DeckWriteTarget,
    write: CommandZoneWrite
  ) => Promise<DeckWriteResult<readonly StoredDeckCard[]>>;
  /**
   * Applies a bulk edit: removes `removeCardIds` and the rows of
   * `clearSlots`, resizes `quantityChanges`, reprints `printingChanges`, adds
   * `addCards` and writes `fields`, all in one unit of work. A reprinted row
   * keeps its id and every other column; when it fills a command-zone slot,
   * the deck's id for that slot follows it. `value` is every row the deck
   * holds afterwards.
   *
   * Answers `stale`, and stores nothing, when the deck holds no row for one of
   * `removeCardIds`, `quantityChanges` or `printingChanges`: the edit was planned on a copy
   * of the deck that another write has moved away from, which is what
   * `expectedVersion` guards against too. This is why it does not reject as
   * the single-row methods do.
   */
  readonly applyBulkEdit: (
    target: DeckWriteTarget,
    edit: BulkEditWrite
  ) => Promise<DeckWriteResult<readonly StoredDeckCard[]>>;
  /**
   * Stores the owner's theme (I-102), or removes it with `null`; the card rows
   * stay as they are. `value` is the theme written.
   */
  readonly writeTheme: (
    target: DeckWriteTarget,
    theme: DeckTheme | null
  ) => Promise<DeckWriteResult<DeckTheme | null>>;
}
