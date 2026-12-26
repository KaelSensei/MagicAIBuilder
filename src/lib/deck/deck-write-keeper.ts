/**
 * The seam between the deck store and what keeps an edit alive while the site
 * cannot save (I-71 slice 11).
 *
 * The store sends every deck write through the installed keeper, when there is
 * one. The keeper itself (`saving-pause.ts`) is loaded on demand by the
 * builder, so this module holds only what the store needs in the first load:
 * the contract, the installed keeper, and how to recognise an edit in a deck
 * read back from the server. With no keeper installed (another page, or its
 * code did not arrive), a failed write rolls back and says so, as it always
 * has.
 *
 * @module deck/deck-write-keeper
 */
import type { AddCardPayload, ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import type { VersionedAnswer } from "@/lib/db/deck-api-answer";
import type { DeckWriteTarget } from "./deck-repository-port";
import type { DeckDetailField } from "./deck-detail-saves";

/** A part of the deck that is not a card, named to the player from the catalogue. */
export type DeckPart = DeckDetailField | "tags" | "format" | "commandZone";

/** What an edit changes, in the player's words: a card by its name, or a part of the deck. */
export type EditSubject =
  { readonly card: string } | { readonly part: DeckPart };

/** One edit on its way to the server. */
export interface DeckEdit<Answer> {
  readonly deckId: string;
  readonly subject: EditSubject;
  /**
   * Whether the edit is taken while saving is paused. `held`: it waits with the
   * others, because it replaces a whole value, often typed by the player.
   * `refused`: a click the player can make again once saving works.
   */
  readonly whilePaused: "held" | "refused";
  /**
   * Whether sending the edit twice is the same as sending it once whatever
   * happened in between: the deck's own fields, which carry no deck version.
   */
  readonly repeatable?: true;
  /**
   * Finds the edit in the deck as the server holds it now.
   *
   * @returns the answer the write would have had, or undefined when the deck
   *   does not hold the edit. Absent for an edit that cannot be recognised.
   */
  readonly savedIn?: (deck: ApiDeck) => Answer | undefined;
}

/** Sends one write to the deck it names. */
export type WriteDeck<Answer> = (target: DeckWriteTarget) => Promise<Answer>;

/** Keeps the edits whose write failed because the site could not save. */
export interface DeckWriteKeeper {
  /**
   * Sends `write` through `enqueue`, and holds it for as long as the site
   * cannot save instead of failing.
   *
   * @returns the write's answer, once it is saved
   * @throws whatever refused the write; `DroppedDeckWriteError` for an edit
   *   refused because saving is paused, which the keeper has reported itself
   */
  readonly keep: <Answer extends VersionedAnswer>(
    edit: DeckEdit<Answer>,
    write: WriteDeck<Answer>,
    enqueue: (deckId: string, write: WriteDeck<Answer>) => Promise<Answer>
  ) => Promise<Answer>;
  /** Tries the held edits again now. Returns false when saving is not paused. */
  readonly retry: () => boolean;
}

let installed: DeckWriteKeeper | undefined;

/** Installs the keeper the deck store sends its writes through; undefined removes it. */
export function installDeckWriteKeeper(
  keeper: DeckWriteKeeper | undefined
): void {
  installed = keeper;
}

/** The installed keeper, if any. */
export function deckWriteKeeper(): DeckWriteKeeper | undefined {
  return installed;
}

/**
 * Finds an added row in the deck read back: the same printing, in the same
 * zone, under an id this browser does not hold yet.
 *
 * @param payload - the card as it was sent
 * @param isHeld - whether this browser already holds a row by its server id
 */
export function addedRowIn(
  payload: AddCardPayload,
  isHeld: (rowId: string) => boolean
): (deck: ApiDeck) => (ApiDeckCard & VersionedAnswer) | undefined {
  return ({ cards }) =>
    cards.find(
      (row) =>
        row.scryfallId === payload.scryfallId &&
        row.zone === (payload.zone ?? "main") &&
        !isHeld(row.id)
    );
}

/** Finds a row's new columns in the deck read back. */
export function changedRowIn(
  cardId: string,
  columns: Readonly<Record<string, unknown>>
): (deck: ApiDeck) => VersionedAnswer | undefined {
  return ({ cards }) => {
    const row = cards.find(({ id }) => id === cardId);
    if (!row) return undefined;
    const stored = new Map<string, unknown>(Object.entries(row));
    const isSaved = Object.entries(columns).every(
      ([column, value]) => stored.get(column) === value
    );
    return isSaved ? {} : undefined;
  };
}

/** Finds a removal in the deck read back: the row is gone. */
export function removedRowIn(
  cardId: string
): (deck: ApiDeck) => VersionedAnswer | undefined {
  return ({ cards }) =>
    cards.some(({ id }) => id === cardId) ? undefined : {};
}
