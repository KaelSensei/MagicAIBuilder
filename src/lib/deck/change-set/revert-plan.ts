/**
 * What taking a change set back does to the deck as it is now (I-58 requirement 7.5).
 *
 * Deck building, pure. Each line is inverted on its own row, so rows the change set never wrote are
 * never touched: on an unchanged deck the result is exactly the deck before, and on a changed one
 * every later edit stays. A line whose row the player edited since is kept and listed, never undone
 * behind their back.
 *
 * Not responsible for: the version check, which the use case does, or the wording.
 *
 * @module deck/change-set/revert-plan
 */
import { isCommanderRow } from "@/lib/deck/bulk-edit-command-zone";
import { storedCopyLimitDeck } from "@/lib/deck/copy-limit-write";
import {
  addsWithinCopyLimit,
  resizesWithinCopyLimit,
} from "@/lib/deck/copy-room-write";
import type {
  DeckCardReprint,
  DeckCardResize,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import {
  restoredDeckCards,
  type RestoredDeckCard,
} from "@/lib/deck/snapshot-restore";
import {
  copiesMoveOf,
  inConsidering,
  type ChangeSetLine,
  type CopiesMove,
} from "./change-set";

/** A removed row that comes back, under the id it had. */
export type ReturningRow = RestoredDeckCard & { readonly id: string };

/**
 * A line that stays as applied.
 *
 * - `edited`: the player changed its row since: another printing, zone or category, a note, the
 *   command zone, or the card taken out and put back.
 * - `noRoom`: the copy limit leaves no room for the card to come back (CR 100.2a, CR 903.5b).
 */
export interface KeptLine {
  readonly name: string;
  readonly why: "edited" | "noRoom";
}

/** The row changes that take a change set back, and what the player is told of them. */
export interface RevertPlan {
  readonly removeCardIds: readonly string[];
  readonly quantityChanges: readonly DeckCardResize[];
  readonly returningRows: readonly ReturningRow[];
  /** Rows that take their former printing back, with its images, its prices and its reason. */
  readonly printingChanges: readonly DeckCardReprint[];
  /** The copies each card has now, and after the revert; a line with nothing left to undo is absent. */
  readonly moves: readonly CopiesMove[];
  readonly kept: readonly KeptLine[];
}

/** The deck a revert is planned on. */
export interface RevertedDeck {
  readonly id: string;
  readonly version: number;
  readonly format: string;
  readonly cards: readonly StoredDeckCard[];
}

/** The part of an applied change set a revert reads. */
export interface AppliedLines {
  readonly lines: readonly ChangeSetLine[];
  /** The deck's version once the lines were in. */
  readonly appliedVersion: number;
}

/** What one line does when it is taken back; null when its effect is already gone. */
type LineRevert =
  | {
      readonly kind: "resize";
      readonly row: StoredDeckCard;
      readonly to: number;
    }
  | { readonly kind: "return"; readonly row: ReturningRow }
  | {
      readonly kind: "reprint";
      readonly row: StoredDeckCard;
      readonly change: DeckCardReprint;
    }
  | { readonly kind: "kept"; readonly line: KeptLine }
  | null;

/**
 * @param applied - the change set to take back
 * @param deck - the deck as it is now, every zone and the command zone included
 * @throws when a removed row cannot be read back; nothing is then written
 */
export function planRevert(
  { lines, appliedVersion }: AppliedLines,
  deck: RevertedDeck
): RevertPlan {
  const reverts = lines.map((line) => revertOf(line, deck));
  const resizes = reverts.flatMap((revert) =>
    revert?.kind === "resize" ? [revert] : []
  );
  const leaving = resizes.filter(({ to }) => to === 0).map(({ row }) => row.id);
  const edited = reverts.flatMap((revert) =>
    revert?.kind === "kept" ? [revert.line] : []
  );
  const reprints = reverts.flatMap((revert) =>
    revert?.kind === "reprint" ? [revert] : []
  );
  const comingBack: ComingBack = {
    quantityChanges: resizes
      .filter(({ to }) => to > 0)
      .map(({ row, to }) => ({ cardId: row.id, quantity: to })),
    returningRows: reverts.flatMap((revert) =>
      revert?.kind === "return" ? [revert.row] : []
    ),
  };
  // An unchanged deck goes back to what it was, legal or not (ADR 0009). Later, the player may have
  // added the same card by hand.
  const { quantityChanges, returningRows } =
    deck.version === appliedVersion
      ? comingBack
      : withinCopyLimit(comingBack, {
          ...deck,
          cards: deck.cards.filter(({ id }) => !leaving.includes(id)),
        });
  const after = new Map<string, number>([
    ...leaving.map((id) => [id, 0] as const),
    ...quantityChanges.map(
      ({ cardId, quantity }) => [cardId, quantity] as const
    ),
  ]);
  const returned = new Set(returningRows.map(({ id }) => id));
  return {
    removeCardIds: leaving,
    quantityChanges,
    returningRows,
    printingChanges: reprints.map(({ change }) => change),
    moves: [
      ...resizes.flatMap(({ row }) => {
        const to = after.get(row.id);
        const { name, quantity: from } = row;
        return to === undefined
          ? []
          : [{ name, from, to, ...inConsidering(row) }];
      }),
      ...returningRows.map((row) => ({
        name: row.name,
        from: 0,
        to: row.quantity,
        ...inConsidering(row),
      })),
      ...reprints.map(({ row: { name, quantity } }) => ({
        name,
        from: quantity,
        to: quantity,
      })),
    ],
    kept: [
      ...edited,
      ...reverts.flatMap((revert): readonly KeptLine[] => {
        const isShort =
          (revert?.kind === "resize" && !after.has(revert.row.id)) ||
          (revert?.kind === "return" && !returned.has(revert.row.id));
        return isShort ? [{ name: revert.row.name, why: "noRoom" }] : [];
      }),
    ],
  };
}

function revertOf(line: ChangeSetLine, deck: RevertedDeck): LineRevert {
  const { cardId, name } = line;
  const row = deck.cards.find(({ id }) => id === cardId);
  if (line.action === "remove") {
    // The row's id never comes back by itself: only a revert gives it.
    const [restored] = restoredDeckCards(deck.id, [line.row]);
    return row === undefined && restored !== undefined
      ? { kind: "return", row: { ...restored, id: cardId } }
      : null;
  }
  if (row === undefined) {
    // Taken out by the player: nothing is left to undo, unless the card came back in a row of its
    // own, by an undo in the editor or a restored version.
    return deck.cards.some((card) => card.name === name)
      ? { kind: "kept", line: { name, why: "edited" } }
      : null;
  }
  if (line.action === "reprint") {
    return isStillInPrinting(row, line.to)
      ? { kind: "reprint", row, change: { cardId, ...line.from } }
      : { kind: "kept", line: { name, why: "edited" } };
  }
  if (line.action === "add" && isEditedSince(line, row)) {
    return { kind: "kept", line: { name, why: "edited" } };
  }
  const to = copiesWithout(copiesMoveOf(line), row.quantity);
  return to === row.quantity ? null : { kind: "resize", row, to };
}

/** An added row had no seat in the command zone; copies are counted apart. */
function isEditedSince(
  line: Extract<ChangeSetLine, { action: "add" }>,
  row: StoredDeckCard
): boolean {
  return (
    row.scryfallId !== line.scryfallId ||
    row.category !== line.category ||
    row.zone !== line.zone ||
    (row.notes ?? "") !== (line.notes ?? "") ||
    row.isCommander ||
    row.isPartner
  );
}

/**
 * Whether the row holds the printing the line gave it, for the same reason. The rest of the row is
 * the player's: a new note, zone or number of copies stays, and does not hold the printing back.
 */
const isStillInPrinting = (
  row: StoredDeckCard,
  { scryfallId, printingSource }: { scryfallId: string; printingSource: string }
): boolean =>
  row.scryfallId === scryfallId && row.printingSource === printingSource;

/**
 * The copies a row keeps without the line's: copies the player added or took out since stay added or
 * taken out, and the row never passes the count it had before the line.
 */
function copiesWithout({ from, to }: CopiesMove, now: number): number {
  const undone = now - (to - from);
  return to > from
    ? Math.min(now, Math.max(from, undone))
    : Math.max(now, Math.min(from, undone));
}

/** The copies that come back. */
type ComingBack = Pick<RevertPlan, "quantityChanges" | "returningRows">;

/**
 * The changes and returning rows the copy limit has room for, each whole or not at all (CR 100.2a,
 * CR 903.5b).
 */
function withinCopyLimit(
  { quantityChanges, returningRows }: ComingBack,
  deck: RevertedDeck
): ComingBack {
  const rule = storedCopyLimitDeck({
    format: deck.format,
    commandZoneNames: deck.cards.filter(isCommanderRow).map(({ name }) => name),
  });
  const allowed = resizesWithinCopyLimit(quantityChanges, deck.cards, rule);
  const fitting = quantityChanges.filter(
    ({ quantity }, index) => allowed[index]?.quantity === quantity
  );
  const resized = new Map(
    fitting.map(({ cardId, quantity }) => [cardId, quantity])
  );
  const cards = deck.cards.map((card) => ({
    ...card,
    quantity: resized.get(card.id) ?? card.quantity,
  }));
  const room = new Map(
    addsWithinCopyLimit(returningRows, cards, rule).map((row) => [
      row.id,
      row.quantity,
    ])
  );
  return {
    quantityChanges: fitting,
    returningRows: returningRows.filter(
      ({ id, quantity }) => room.get(id) === quantity
    ),
  };
}
