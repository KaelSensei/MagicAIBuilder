/**
 * What the deck store can undo: one change to one card, or the changes one
 * action made to several cards, taken back together (I-37 requirement 5.2).
 *
 * Deck building, pure. The store applies and saves; this module only says what
 * an entry of the undo stack holds, and what is left of it once some of its
 * cards were refused.
 *
 * @module deck/change-batch
 */
import type { CardPrintingChange } from "./bulk-edit";
import type { CommandZoneChange } from "./command-zone-undo";
import type { CardCategory, DeckCard, DeckZone } from "./types";

/** One change to one card. */
export type DeckChange =
  | { type: "ADD_CARD"; deckId: string; card: DeckCard }
  | { type: "REMOVE_CARD"; deckId: string; card: DeckCard }
  // The copies of a row already held: − and + in the editor, or an add to it.
  | {
      type: "SET_QUANTITY";
      deckId: string;
      cardId: string;
      from: number;
      to: number;
    }
  | {
      type: "MOVE_ZONE";
      deckId: string;
      cardId: string;
      from: DeckZone;
      to: DeckZone;
    }
  | {
      type: "SET_CATEGORY";
      deckId: string;
      cardId: string;
      from: CardCategory;
      to: CardCategory;
    };

/** The copies of one row, before and after. */
export type CopiesChange = Extract<DeckChange, { type: "SET_QUANTITY" }>;

/** The changes of one action on several cards: one entry of the undo stack. */
export interface ChangeBatch {
  readonly type: "BATCH";
  readonly deckId: string;
  readonly changes: readonly DeckChange[];
}

/** The rows one Bulk Edit changed to another printing, taken back in one request. */
export interface PrintingBatch {
  readonly type: "SET_PRINTINGS";
  readonly deckId: string;
  readonly changes: readonly CardPrintingChange[];
}

/** A reviewed change set, which the server takes back from its own record (I-57 slice 9). */
export interface AppliedChangeSetEntry {
  readonly type: "CHANGE_SET";
  readonly deckId: string;
  readonly changeSetId: string;
}

/** One entry of the undo stack. */
export type DeckAction =
  | DeckChange
  | ChangeBatch
  | PrintingBatch
  | CommandZoneChange
  | AppliedChangeSetEntry;

/** The entry that takes back the removal of these rows, as they were. */
export function removalOf(
  deckId: string,
  cards: readonly DeckCard[]
): ChangeBatch {
  return {
    type: "BATCH",
    deckId,
    changes: cards.map((card) => ({ type: "REMOVE_CARD", deckId, card })),
  };
}

/**
 * The entry that sends rows back to the zones they came from.
 *
 * @param cards - the rows as they were before the move
 * @param to - the zone they all went to
 */
export function moveOf(
  deckId: string,
  cards: readonly DeckCard[],
  to: DeckZone
): ChangeBatch {
  return {
    type: "BATCH",
    deckId,
    changes: cards.map(({ id: cardId, zone: from }) => ({
      type: "MOVE_ZONE",
      deckId,
      cardId,
      from,
      to,
    })),
  };
}

/**
 * The entry that files rows back under the categories they had.
 *
 * @param cards - the rows as they were before the change
 * @param to - the category they were all filed under
 */
export function recategorizationOf(
  deckId: string,
  cards: readonly DeckCard[],
  to: CardCategory
): ChangeBatch {
  return {
    type: "BATCH",
    deckId,
    changes: cards.map(({ id: cardId, category: from }) => ({
      type: "SET_CATEGORY",
      deckId,
      cardId,
      from,
      to,
    })),
  };
}

/** The id of the row a change is about. */
export function changedCardId(change: DeckChange): string {
  return "card" in change ? change.card.id : change.cardId;
}

/** A change about another row; the change itself when it is not about `previousId`. */
function changeOfRow(
  change: DeckChange,
  previousId: string,
  savedId: string
): DeckChange {
  if (changedCardId(change) !== previousId) return change;
  return "card" in change
    ? { ...change, card: { ...change.card, id: savedId } }
    : { ...change, cardId: savedId };
}

/**
 * The undo stack once a row has another id. A removed card put back is a new
 * row for the server, so the changes made to it before its removal have to
 * name that row, or undoing them finds no card.
 *
 * @param stack - the undo stack now
 * @param previousId - the id the row had
 * @param savedId - the id it has now
 * @returns the stack; a batch about other rows only stays the same object,
 *   since the store finds a batch being saved by its identity
 */
export function withRowRenamed(
  stack: readonly DeckAction[],
  previousId: string,
  savedId: string
): DeckAction[] {
  return stack.map((action) => {
    if (action.type === "SET_PRINTINGS") {
      return {
        ...action,
        changes: action.changes.map((change) =>
          change.cardId === previousId ? { ...change, cardId: savedId } : change
        ),
      };
    }
    // A zone put back is saved as new rows, and a change set is the server's: neither entry names a
    // row to follow.
    if (action.type === "SET_COMMAND_ZONE" || action.type === "CHANGE_SET")
      return action;
    if (action.type !== "BATCH")
      return changeOfRow(action, previousId, savedId);
    if (!action.changes.some((c) => changedCardId(c) === previousId))
      return action;
    return {
      ...action,
      changes: action.changes.map((c) => changeOfRow(c, previousId, savedId)),
    };
  });
}

/**
 * The undo stack once a batch is saved, without the cards that were refused.
 *
 * @param stack - the undo stack now; the batch may have left it already, when
 *   the player undid it before it was saved
 * @param batch - the entry, as it was recorded
 * @param refusedIds - the ids of the rows the server refused to change
 * @returns the stack, without the entry when nothing of it was saved
 */
export function withoutRefusedChanges(
  stack: readonly DeckAction[],
  batch: ChangeBatch,
  refusedIds: ReadonlySet<string>
): DeckAction[] {
  if (refusedIds.size === 0) return [...stack];
  const changes = batch.changes.filter(
    (change) => !refusedIds.has(changedCardId(change))
  );
  return stack.flatMap((action) => {
    if (action !== batch) return [action];
    return changes.length > 0 ? [{ ...batch, changes }] : [];
  });
}

/** What an undone batch leaves behind. */
export interface UndoneBatch {
  readonly stack: DeckAction[];
  /** Its changes that could not be taken back. */
  readonly changes: readonly DeckChange[];
}

/**
 * The undo stack once every change of a batch was tried. A change that could
 * not be taken back is on the stack again by then, alone; the ones of this
 * batch become one entry, so that the next undo tries them together.
 */
export function withLeftOversTogether(
  stack: readonly DeckAction[],
  batch: ChangeBatch
): UndoneBatch {
  const changes = batch.changes.filter((change) => stack.includes(change));
  if (changes.length === 0) return { stack: [...stack], changes };
  const tried = new Set<DeckAction>(changes);
  return {
    stack: [
      ...stack.filter((action) => !tried.has(action)),
      { ...batch, changes },
    ],
    changes,
  };
}

/** The undo stack with a change of copies on top, and that entry. */
export interface RecordedCopies {
  readonly stack: DeckAction[];
  readonly change: CopiesChange;
}

/**
 * Records a step of a row's copies. The steps made while the row is still being
 * saved are one entry, from the copies it had before the first of them: only
 * the last of them says what the server ends up holding.
 *
 * @param stack - the undo stack now
 * @param saving - the entry of this row's steps still being saved, if any; one
 *   the player already took back has left the stack, and is not joined
 * @param step - the new step
 */
export function withCopiesStep(
  stack: readonly DeckAction[],
  saving: CopiesChange | undefined,
  step: CopiesChange
): RecordedCopies {
  const joins = saving !== undefined && stack.includes(saving);
  const change = joins ? { ...step, from: saving.from } : step;
  return {
    stack: [...stack.filter((action) => action !== saving), change],
    change,
  };
}

/**
 * The undo stack once the steps of an entry are settled.
 *
 * @param change - the entry, as {@link withCopiesStep} recorded it
 * @param saved - the copies the server holds: fewer steps when some were refused
 * @returns the stack, without the entry when the row is back where it started
 */
export function withCopiesSaved(
  stack: readonly DeckAction[],
  change: CopiesChange | undefined,
  saved: number
): DeckAction[] {
  return stack.flatMap((action) => {
    if (!change || action !== change) return [action];
    return saved === change.from ? [] : [{ ...change, to: saved }];
  });
}
