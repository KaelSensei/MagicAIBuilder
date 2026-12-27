/**
 * Adds a whole completion proposal to its deck: the deck is saved as a snapshot, then every line is
 * written at once or not at all (I-76 requirement 8.1).
 *
 * Deck building, browser use case over the deck's own routes. The cards are read before the
 * snapshot, so a card Scryfall does not know leaves no snapshot behind. The rows go through
 * `PATCH /api/decks/[id]/cards`, one transaction that names the version the proposal was made from.
 * Because that version must still be current, the snapshot taken just before holds exactly the deck
 * the cards are added to.
 *
 * Not responsible for: choosing the cards (`propose-completion.ts`), the player's words, or going
 * back, which is the snapshot's own restore.
 *
 * @module deck/add-completion
 */
import {
  applyCardChanges,
  type AddCardPayload,
  type ApiDeck,
} from "@/lib/db/deck-api";
import {
  isMisfitRefusal,
  isSignedOutRefusal,
  isStaleDeckRefusal,
  mayHaveBeenSaved,
} from "@/lib/db/deck-api-answer";
import { createSnapshot } from "@/lib/db/snapshot-api";
import { logger } from "@/lib/logger";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { BasicLandCount } from "./basic-land-split";
import { fetchCardsByIdInBatches, fetchInBatches } from "./batch-fetch";
import type { CompletionAnswerLine } from "./completion-answer";
import type { HeldBasicRow } from "./held-basics";
import { makeDeckCard } from "./store-card-faces";
import { addCardPayload } from "./store-factories";

/** One proposed card of a batch. */
type BatchLine = Pick<CompletionAnswerLine, "scryfallId" | "name">;

/** What one click adds. */
export interface CompletionBatch {
  /** The version the proposal was made from, as the page has followed it since. */
  readonly deckVersion: number;
  readonly lines: readonly BatchLine[];
  /** The basics to give, each at least once. */
  readonly basics: readonly BasicLandCount[];
  readonly heldBasics: readonly HeldBasicRow[];
}

/** The deck a batch goes to, and the name its state before is saved under. */
export interface CompletionTarget {
  readonly deckId: string;
  readonly snapshotName: string;
}

/** The batch is in the deck, and what puts the deck back. */
export interface CompletionAdded {
  readonly kind: "added";
  readonly snapshotId: string;
  readonly snapshotName: string;
  readonly lines: readonly BatchLine[];
  readonly basics: readonly BasicLandCount[];
  /** Cards the route left out: it stores no copy past the copy limit, and does not say so. */
  readonly noRoom: readonly string[];
  /** The deck's version after the write: the only one an undo may replace. */
  readonly version: number;
}

/**
 * How an add ended.
 *
 * - `failed`: Scryfall did not answer, or the server refused the cards. Nothing was written.
 * - `notSaved`: no snapshot, so nothing was written.
 * - `signedOut`: the session has ended, so nothing was written.
 * - `deckChanged`: the deck is no longer the one reviewed (409), so nothing was written.
 * - `refused`: a card no longer fits the deck or is no longer owned (422), so nothing was written.
 * - `noData`: Scryfall does not know these cards, so nothing was written.
 * - `noRoom`: the copy limit left no room for any card, so none was stored.
 * - `unsure`: the cards were sent and no clear answer came back; they may be in the deck.
 */
export type AddCompletionOutcome =
  | CompletionAdded
  | {
      readonly kind:
        "failed" | "notSaved" | "signedOut" | "deckChanged" | "refused";
    }
  | { readonly kind: "noData" | "noRoom"; readonly names: readonly string[] }
  | { readonly kind: "unsure"; readonly snapshotName: string };

/**
 * Reads the cards, saves the deck, then writes every line in one request. It never rejects: each
 * failure is an outcome, and its error goes to the log.
 *
 * @param target - the deck and the snapshot's name
 * @param batch - the cards and basics to add
 * @returns how it ended
 */
export async function addCompletion(
  target: CompletionTarget,
  batch: CompletionBatch
): Promise<AddCompletionOutcome> {
  let rows: NewRows;
  try {
    rows = await newRowsOf(batch);
  } catch (error) {
    logger.error("Cards not read", "addCompletion.cards", error);
    return { kind: "failed" };
  }
  return rows.kind === "noData"
    ? rows
    : saveThenWrite(target, batch, rows.addCards);
}

async function saveThenWrite(
  { deckId, snapshotName }: CompletionTarget,
  batch: CompletionBatch,
  addCards: readonly AddCardPayload[]
): Promise<AddCompletionOutcome> {
  let snapshotId: string;
  try {
    ({ id: snapshotId } = await createSnapshot(deckId, snapshotName));
  } catch (error) {
    logger.error("Deck not saved", "addCompletion.snapshot", error);
    return { kind: isSignedOutRefusal(error) ? "signedOut" : "notSaved" };
  }
  try {
    const deck = await write(deckId, batch, addCards);
    const { lines, noRoom } = linesStored(batch.lines, deck);
    if (lines.length + batch.basics.length === 0) {
      return { kind: "noRoom", names: noRoom };
    }
    return {
      kind: "added",
      snapshotId,
      snapshotName,
      lines,
      basics: batch.basics,
      noRoom,
      // A write that named version n and was accepted leaves n + 1.
      version: deck.version ?? batch.deckVersion + 1,
    };
  } catch (error) {
    logger.error("Proposal not added", "addCompletion.write", error);
    return writeFailure(error, snapshotName);
  }
}

function writeFailure(
  error: unknown,
  snapshotName: string
): AddCompletionOutcome {
  if (isStaleDeckRefusal(error)) return { kind: "deckChanged" };
  if (isSignedOutRefusal(error)) return { kind: "signedOut" };
  if (isMisfitRefusal(error)) return { kind: "refused" };
  return mayHaveBeenSaved(error)
    ? { kind: "unsure", snapshotName }
    : { kind: "failed" };
}

/** A basic the deck holds gets more copies in its row; everything else is a new main-deck row. */
function write(
  deckId: string,
  { deckVersion, basics, heldBasics }: CompletionBatch,
  addCards: readonly AddCardPayload[]
): Promise<ApiDeck> {
  const given = new Map(basics.map(({ name, count }) => [name, count]));
  return applyCardChanges(deckId, {
    expectedVersion: deckVersion,
    fromCompletion: true,
    removeCardIds: [],
    quantityChanges: heldBasics.flatMap(({ cardId, name, quantity }) => {
      const count = given.get(name);
      return count === undefined
        ? []
        : [{ cardId, quantity: quantity + count }];
    }),
    addCards,
  });
}

/** A new row's card by its name, its copies, and its data when Scryfall gave it. */
interface NewRow {
  readonly name: string;
  readonly quantity: number;
  readonly card: ScryfallCard | undefined;
  /** `owned` for a proposed card, which the collection holds; a basic is found by name. */
  readonly printingSource: PrintingSource;
}

/** Every new row, or the names of those Scryfall has no data for: never only a part of them. */
type NewRows =
  | { readonly kind: "rows"; readonly addCards: readonly AddCardPayload[] }
  | { readonly kind: "noData"; readonly names: readonly string[] };

async function newRowsOf({
  lines,
  basics,
  heldBasics,
}: CompletionBatch): Promise<NewRows> {
  const held = new Set(heldBasics.map(({ name }) => name));
  const newBasics = basics.filter(({ name }) => !held.has(name));
  const cards = await fetchCardsByIdInBatches(
    lines.map(({ scryfallId }) => scryfallId)
  );
  const lands = await fetchInBatches(newBasics.map(({ name }) => ({ name })));
  const byId = new Map(cards.map((card) => [card.id, card]));
  const byName = new Map(lands.map((card) => [card.name, card]));
  const rows: readonly NewRow[] = [
    ...lines.map(({ scryfallId, name }) => ({
      name,
      quantity: 1,
      card: byId.get(scryfallId),
      printingSource: "owned" as const,
    })),
    ...newBasics.map(({ name, count }) => ({
      name,
      quantity: count,
      card: byName.get(name),
      printingSource: "legacy" as const,
    })),
  ];
  const names = rows.flatMap(({ name, card }) => (card ? [] : [name]));
  if (names.length > 0) return { kind: "noData", names };
  return {
    kind: "rows",
    addCards: rows.flatMap(({ card, quantity, printingSource }) =>
      card
        ? [addCardPayload({ ...makeDeckCard(card), quantity, printingSource })]
        : []
    ),
  };
}

/**
 * Which lines the saved deck holds. The route drops a row the copy limit leaves no room for (CR
 * 903.5b), such as a card the sideboard already holds, which the proposal does not count.
 */
function linesStored(
  lines: readonly BatchLine[],
  deck: ApiDeck
): Pick<CompletionAdded, "lines" | "noRoom"> {
  const stored = new Set(
    deck.cards
      .filter(({ zone }) => zone === "main")
      .map(({ scryfallId }) => scryfallId)
  );
  return {
    lines: lines.filter(({ scryfallId }) => stored.has(scryfallId)),
    noRoom: lines
      .filter(({ scryfallId }) => !stored.has(scryfallId))
      .map(({ name }) => name),
  };
}
