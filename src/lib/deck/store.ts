"use client";
// Zustand deck store — manages all deck state (synced to DB via API routes)
import { create } from "zustand";
import type { StoreApi } from "zustand";
import type {
  BracketLevel,
  Deck,
  DeckCard,
  DeckZone,
  CardCategory,
  CommandZonePrinting,
  PrintingChoice,
  PrintingColumns,
} from "./types";
import { isPrintingNamed } from "./types";
import type { DeckFormat } from "./formats";
import { loadSortPreference, saveSortPreference } from "./sort";
import type { SortField, SortDirection, GroupBy, SortPreference } from "./sort";
import { detectPairingType, pairCommanders } from "./pairing";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { getCardById } from "@/lib/scryfall/client";
import { isBasicLand } from "@/lib/scryfall/type-line";
import { commandZoneExceptions } from "@/lib/deck/color-identity";
import {
  copiesWithinLimit,
  deckCopyLimit,
  type CopyLimitCard,
} from "@/lib/deck/multiples";
import {
  copiesCountedFor,
  copiesOf,
  isCountedZone,
} from "@/lib/deck/counted-copies";
import { deleteOnServer, type DeckDeletion } from "@/lib/deck/deck-deletion";
import {
  libraryAfterReading,
  listingFailure,
} from "@/lib/deck/deck-library-merge";
import { readDeckLibrary } from "@/lib/deck/deck-library-read";
import {
  addedRowIn,
  changedRowIn,
  deckWriteKeeper,
  removedRowIn,
  type DeckEdit,
  type DeckPart,
  type WriteDeck,
} from "@/lib/deck/deck-write-keeper";
import { DECK_LISTING_MAX_PAGE_SIZE } from "@/lib/deck/deck-listing-page-size";
import * as deckApi from "@/lib/db/deck-api";
import {
  DeckApiError,
  isStaleDeckRefusal,
  readAnsweredVersion,
} from "@/lib/db/deck-api-answer";
import { useCollectionStore } from "@/lib/collection/store";
import {
  deckOpenErrorFrom,
  type DeckOpenError,
} from "@/lib/deck/deck-open-error";
import {
  DECK_FAILURE_TOASTS,
  openFailureToast,
} from "@/lib/deck/failure-toasts";
import {
  DECK_NOTICE_TOASTS,
  commanderGameChangerToast,
  gameChangerAddedToast,
  partlyMovedToast,
  bannedAsCommanderToast,
  refusedCompanionToast,
  undonePartlyToast,
  unpairableToast,
} from "@/lib/deck/notice-toasts";
import { useToastStore, type ToastMessage } from "@/hooks/useToast";
import { logger } from "@/lib/logger";
import {
  storedSearchViewMode,
  storeSearchViewMode,
  type SearchViewMode,
} from "@/lib/search/search-view-preference";
import {
  companionRefusalIn,
  isScryfallCompanionCard,
} from "@/lib/deck/companion";
import { isBannedAsCommander } from "@/lib/deck/format-standing";
import {
  addCardPayload,
  restoredCardPayload,
  apiDeckToStoreDeck,
  createEmptyDeck,
  isDeckStub,
  makeDeckCard,
} from "./store-factories";
import { inPrinting, printingColumns } from "./store-card-faces";
import { cardsFromZoneSource, deckFromZoneCards } from "./zone-source";
import { isGameChangerInFormat } from "./game-changer-mark";
import { withListedStatus, type OpenDeckLists } from "./listed-status";
import { withLoadedCardCount } from "./loaded-card-count";
import { withDeckToReload } from "./reload-on-next-open";
import { themeKey } from "./theme-key";
import {
  createDeckWriteQueue,
  DroppedDeckWriteError,
} from "./deck-write-queue";
import type { BulkEdit } from "./bulk-edit";
import type { PrintingSource } from "@/lib/printing/printing-source";
import {
  changedCardId,
  moveOf,
  recategorizationOf,
  removalOf,
  withCopiesSaved,
  withCopiesStep,
  withLeftOversTogether,
  withoutRefusedChanges,
  withRowRenamed,
  type AppliedChangeSetEntry,
  type ChangeBatch,
  type CopiesChange,
  type DeckAction,
  type DeckChange,
  type PrintingBatch,
} from "./change-batch";
import { oneAtATime } from "./one-at-a-time";
import {
  createDeckDetailSaves,
  type DeckDetailField,
  type DetailSave,
} from "./deck-detail-saves";
import {
  commandZoneOf,
  restoreCommanderAfterFailedSave,
  restorePartnerAfterFailedSave,
  type CommandZone,
  type FailedCommanderSave,
} from "./commander-save-recovery";
import { withSavedCommandRows } from "./command-zone-rows";
import {
  commandZoneEditOf,
  holdsSameCards,
  zoneToRestore,
  type CommandZoneChange,
} from "./command-zone-undo";
import { planCardAddition, type CardAdditionResult } from "./card-addition";
import {
  commandZoneRequest,
  savedRowsBySlot,
  type CommandSlotEdit,
  type CommandZoneEdit,
} from "./command-zone-change";
import {
  clearGuestDeck,
  createGuestDeck,
  GUEST_DECK_ID,
  isGuestDeckId,
  loadGuestDeck,
  saveGuestDeck,
} from "./guest-deck";
import {
  browserStorage,
  createOpenDeckMemory,
  noLongerOpens,
  withReopenedDeck,
} from "./open-deck-memory";

export type { DeckAction } from "./change-batch";

function withoutCard(cards: DeckCard[], cardId: string): DeckCard[] {
  return cards.filter((card) => card.id !== cardId);
}

function restoreUndoCard(cards: DeckCard[], restored: DeckCard): DeckCard[] {
  return cards.some((card) => card.id === restored.id) ? cards : [...cards, restored];
}

function replaceUndoCardId(cards: DeckCard[], previousId: string, savedId: string): DeckCard[] {
  return cards.map((card) => card.id === previousId ? { ...card, id: savedId } : card);
}

function restoreCardCategory(cards: DeckCard[], cardId: string, attempted: CardCategory, confirmed: CardCategory): DeckCard[] {
  return cards.map((card) => card.id === cardId && card.category === attempted
    ? { ...card, category: confirmed } : card);
}

function restoreCardNotes(cards: DeckCard[], cardId: string, attempted: DeckCard["notes"], confirmed: DeckCard["notes"]): DeckCard[] {
  return cards.map((card) => card.id === cardId && card.notes === attempted
    ? { ...card, notes: confirmed } : card);
}

function restoreRemovedCard(cards: DeckCard[], removedCard: DeckCard, followingCardIds: ReadonlySet<string>): DeckCard[] {
  if (cards.some((card) => card.id === removedCard.id)) return cards;
  const followingIndex = cards.findIndex((card) => followingCardIds.has(card.id));
  const restoreIndex = followingIndex < 0 ? cards.length : followingIndex;
  return [...cards.slice(0, restoreIndex), removedCard, ...cards.slice(restoreIndex)];
}

/**
 * Warns, before the save, when the card being added to `deck` is a Game Changer, with the
 * deck's Game Changer total once it joins: the deck list's and the commander's.
 */
function warnIfGameChangerAdded(deck: Deck, added: DeckCard): void {
  if (!isGameChangerInFormat(added, deck.format)) return;
  const held =
    deck.cards.filter((card) => card.isGameChanger).length +
    (deck.commander?.isGameChanger ? 1 : 0);
  useToastStore
    .getState()
    .add("warning", gameChangerAddedToast(added.name, held + 1));
}

function uniqueDeckCards(deck: Pick<Deck, "cards" | "maybeboard">): DeckCard[] {
  return cardsFromZoneSource(deck);
}

/** Every row of the deck: the command zone's, then those of the list. */
function everyRow(deck: Deck): DeckCard[] {
  const { commander, partner, companion } = deck;
  return [commander, partner, companion, ...uniqueDeckCards(deck)].filter(
    (card) => card !== null
  );
}

/**
 * The copies of `card` this deck may hold: four in a constructed deck
 * (CR 100.2a), one in a singleton deck (CR 903.5b), with the exemptions
 * `maxQuantity` grants basic lands and the cards whose own text allows more.
 * The limit is the deck's stored format, never a fixed Commander one, and a
 * commander with no maximum deck size lifts the size cap (CR 903.5e).
 */
function copyLimit(
  deck: Pick<Deck, "format" | "commander" | "partner">,
  card: CopyLimitCard
): number {
  return deckCopyLimit(card, { format: deck.format, exceptions: commandZoneExceptions(deck) });
}

/**
 * The copies of `card` the deck may still take in `zone`: its copy limit less
 * the copies already counted there. CR 100.2a: the main deck and the sideboard
 * together hold at most four; CR 903.5b: a Commander deck holds one, its
 * command zone included. Every row of the name counts, whatever its printing;
 * Considering is weighed alone (`copiesCountedFor`). Zero or less when full.
 */
function copyRoom(deck: Deck, card: CopyLimitCard, zone: DeckZone): number {
  const counted = {
    cards: uniqueDeckCards(deck),
    commander: deck.commander,
    partner: deck.partner,
  };
  return copyLimit(deck, card) - copiesCountedFor(counted, card.name, zone);
}

/**
 * A row's copies after a step of `delta`: a raise stops at the room the deck
 * has left (`copyRoom`), a lowering always goes through and keeps one copy.
 */
function steppedQuantity(
  quantity: number,
  delta: number,
  room: number
): number {
  if (delta <= 0) return Math.max(1, quantity + delta);
  return quantity + Math.max(0, Math.min(delta, room));
}

/** A row moving from one zone to another. */
interface ZoneMove {
  readonly card: DeckCard;
  readonly from: DeckZone;
  readonly to: DeckZone;
}

/**
 * Whether a move would put the deck past the card's copy limit. Only a row
 * entering the deck from Considering adds copies the limit counts (CR 100.2a,
 * CR 903.5b); a move between the main deck and the sideboard, or into
 * Considering, never does.
 */
function moveExceedsCopyLimit(
  deck: Deck,
  { card, from, to }: ZoneMove
): boolean {
  if (isCountedZone(from) || !isCountedZone(to)) return false;
  return card.quantity > copyRoom(deck, card, to);
}

/**
 * Checks whether two name sets have identical membership.
 *
 * @param current - Values already held in store state.
 * @param next - Values supplied by the latest enrichment query.
 * @returns Whether no store-visible value changed.
 */
function setsContainSameValues(
  current: ReadonlySet<string>,
  next: ReadonlySet<string>
): boolean {
  if (current.size !== next.size) return false;
  for (const value of current) {
    if (!next.has(value)) return false;
  }
  return true;
}

/** What the collection says of a card's printing (I-57 requirement 2.4). */
interface OwnedPrinting {
  /** The owned printing that takes the requested one's place, or null to keep that one. */
  readonly other: ScryfallCard | null;
  /** `owned` when the printing kept is an owned one; else `legacy`: no rule chose it. */
  readonly printingSource: PrintingSource;
}

const NOT_OWNED: OwnedPrinting = { other: null, printingSource: "legacy" };

/**
 * Uses an owned printing of the requested card when the local collection can
 * identify one. The collection itself is read-only during deck construction.
 */
export async function getOwnedPrinting(
  card: Pick<ScryfallCard, "id" | "name">
): Promise<OwnedPrinting> {
  const { collectionCards, collectionCardsFoil } = useCollectionStore.getState();
  const ownedCards = [
    ...Object.values(collectionCards),
    ...Object.values(collectionCardsFoil),
  ];
  const owned = ownedCards.filter(
    ({ name, quantity }) => name === card.name && quantity > 0
  );
  const isOwned = owned.some(({ scryfallId }) => scryfallId === card.id);
  const asGiven = isOwned ? { ...NOT_OWNED, printingSource: "owned" as const } : NOT_OWNED;
  const other = owned.find(({ scryfallId }) => scryfallId !== card.id);
  if (!other) return asGiven;

  try {
    return {
      other: await getCardById(other.scryfallId),
      printingSource: "owned",
    };
  } catch {
    return asGiven;
  }
}

/**
 * The row `addCard` adds, flagged from the open deck's lists: in the printing
 * the player, their decklist or their rule gives, or in an owned one first.
 */
async function rowToAdd(
  lists: OpenDeckLists,
  card: ScryfallCard,
  choice: PrintingChoice
): Promise<DeckCard> {
  if (typeof choice === "object")
    return inPrinting(withListedStatus(makeDeckCard(card), lists), choice);
  const { other, printingSource } = isPrintingNamed(choice)
    ? { other: null, printingSource: choice }
    : await getOwnedPrinting(card);
  return { ...withListedStatus(makeDeckCard(other ?? card), lists), printingSource };
}

/** The row `addDeckCard` adds: in the printing the player's rule gives, else in an owned one first. */
async function builtRow(
  lists: OpenDeckLists,
  card: DeckCard,
  ruled: PrintingColumns | undefined
): Promise<DeckCard> {
  if (ruled) return inPrinting(withListedStatus(card, lists), ruled);
  const { other, printingSource } = card.scryfallId
    ? await getOwnedPrinting({ id: card.scryfallId, name: card.name })
    : NOT_OWNED;
  return {
    ...withListedStatus(other ? makeDeckCard(other) : card, lists),
    printingSource,
  };
}

/**
 * The row of `deck` that takes one more copy when `card` is added to `zone`, if there is one. A
 * printing the player or their decklist names raises only its own row, so the deck keeps both
 * printings (I-57 requirement 2.1); any other add raises the card's row whatever its printing.
 */
function rowTakingCopy(
  deck: Deck,
  card: ScryfallCard,
  { zone, printing }: Required<Pick<CardAddition, "zone" | "printing">>
): DeckCard | undefined {
  return uniqueDeckCards(deck).find(
    (row) =>
      row.name === card.name &&
      row.zone === zone &&
      (!isPrintingNamed(printing) || (row.scryfallId ?? row.id) === card.id)
  );
}

function syncDeckCards(deck: Deck, cards: readonly DeckCard[]): Deck {
  return deckFromZoneCards(deck, cards);
}

/**
 * The deck after an edit of its card rows: zones re-read, `cardCount` back in
 * step with the rows held, and the edit dated.
 */
function updateDeckCards(
  deck: Deck,
  update: (cards: DeckCard[]) => DeckCard[]
): Deck {
  return withLoadedCardCount({
    ...syncDeckCards(deck, update(uniqueDeckCards(deck))),
    updatedAt: new Date(),
  });
}

interface PendingQuantityWrite {
  confirmedQuantity: number;
  /** The undo entry of the presses being saved; none for a write that leaves no undo. */
  readonly change?: CopiesChange;
  promise: Promise<void>;
}

const pendingQuantityWrites = new Map<string, PendingQuantityWrite>();

function setCardsZone(
  deck: Deck,
  cardIds: ReadonlySet<string>,
  zone: DeckZone
): Deck {
  return updateDeckCards(deck, (cards) =>
    cards.map((card) =>
      cardIds.has(card.id)
        ? { ...card, zone, isMaybeboard: zone === "maybeboard" }
        : card
    )
  );
}

interface PendingZoneWrite {
  confirmedZone: DeckZone;
  tail: Promise<void>;
}

const pendingZoneWrites = new Map<string, PendingZoneWrite>();

interface PendingNotesWrite {
  confirmedNotes: string | null | undefined;
  tail: Promise<void>;
}

const pendingNotesWrites = new Map<string, PendingNotesWrite>();

interface PendingCategoryWrite {
  confirmedCategory: CardCategory;
  tail: Promise<unknown>;
}

const pendingCategoryWrites = new Map<string, PendingCategoryWrite>();

/** The name, description, brackets and budget saves still running, per deck. */
const deckDetailSaves = createDeckDetailSaves();
let pendingFormatWrites = 0;
let pendingBulkRemovals = 0;
let pendingCardAdditionsAndRemovals = 0;
/**
 * The other deck writes in flight: the command zone, the tags, a whole deck
 * card, a printing swap, a bulk edit, and creating, duplicating or deleting a
 * deck. Without this count, the first of two overlapping writes to settle
 * reported the deck saved, and the commitment index was read on that signal
 * before the second write was saved.
 */
let pendingOtherWrites = 0;

/**
 * The decks map with one deck's version replaced; the map itself when the
 * deck is not held or already holds that version, so nothing re-renders.
 */
function withDeckVersion(
  state: Pick<DeckStore, "decks">,
  deckId: string,
  version: number | undefined
): Pick<DeckStore, "decks"> {
  const deck = state.decks[deckId];
  if (!deck || deck.version === version) return state;
  return { decks: { ...state.decks, [deckId]: { ...deck, version } } };
}

/**
 * The queue every versioned write of this store goes through: it sends the
 * version the store holds at that moment and adopts the one answered
 * (`deck-write-queue.ts`). The store is read lazily, since this queue is
 * created before it.
 */
const deckWrites = createDeckWriteQueue(
  {
    held: (deckId) => useDeckStore.getState().decks[deckId]?.version,
    adopt: (deckId, version) =>
      useDeckStore.setState((state) => withDeckVersion(state, deckId, version)),
    forget: (deckId) =>
      useDeckStore.setState((state) => withDeckVersion(state, deckId, undefined)),
  },
  isStaleDeckRefusal
);

/** Sends a write that waits for no other: the deck's own fields carry no version. */
const sendAtOnce = <Answer>(
  deckId: string,
  write: WriteDeck<Answer>
): Promise<Answer> => write({ deckId });

/**
 * Sends one edit, through the installed keeper when there is one, so that the
 * edit waits while the site cannot save. A guest deck is saved in this browser
 * and has nothing to wait for.
 */
function sendEdit<Answer extends deckApi.VersionedAnswer>(
  edit: DeckEdit<Answer>,
  write: WriteDeck<Answer>,
  enqueue: (
    deckId: string,
    write: WriteDeck<Answer>
  ) => Promise<Answer> = deckWrites.send
): Promise<Answer> {
  const keeper = isGuestDeckId(edit.deckId) ? undefined : deckWriteKeeper();
  return keeper
    ? keeper.keep(edit, write, enqueue)
    : enqueue(edit.deckId, write);
}

/** Saves a new row. */
function sendAddedRow(
  deckId: string,
  payload: deckApi.AddCardPayload
): Promise<deckApi.ApiDeckCard & deckApi.VersionedAnswer> {
  return sendEdit(
    {
      deckId,
      subject: { card: payload.name },
      whilePaused: "refused",
      savedIn: addedRowIn(payload, (rowId) => {
        const { [deckId]: deck } = useDeckStore.getState().decks;
        // The deck can leave the store while its edit waits.
        return deck && uniqueDeckCards(deck).some(({ id }) => id === rowId);
      }),
    },
    (target) => deckApi.addCard(target, payload)
  );
}

/** Removes a row. */
function sendRemovedRow(
  deckId: string,
  { id, name }: Pick<DeckCard, "id" | "name">
): Promise<deckApi.VersionedAnswer> {
  return sendEdit(
    {
      deckId,
      subject: { card: name },
      whilePaused: "refused",
      savedIn: removedRowIn(id),
    },
    (target) => deckApi.removeCard(target, id)
  );
}

/** The new values of some of a row's columns. */
interface RowChange {
  readonly cardId: string;
  readonly columns: Readonly<Record<string, unknown>>;
  /** `held` for a change the player did not press for; see {@link DeckEdit.whilePaused}. */
  readonly whilePaused?: "held";
}

/** Saves some columns of a row the deck holds. */
function sendChangedRow(
  deckId: string,
  { cardId, columns, whilePaused }: RowChange,
  write: WriteDeck<deckApi.VersionedAnswer> = (target) =>
    patchCardRow(target, cardId, columns)
): Promise<deckApi.VersionedAnswer> {
  const { [deckId]: deck } = useDeckStore.getState().decks;
  const row = deck && everyRow(deck).find((card) => card.id === cardId);
  return sendEdit(
    {
      deckId,
      subject: { card: row?.name ?? "" },
      // A note is typed: it waits with the others instead of being typed again.
      whilePaused: whilePaused ?? ("notes" in columns ? "held" : "refused"),
      savedIn: changedRowIn(cardId, columns),
    },
    write
  );
}

/** New values of the deck's own fields, as the store holds them. */
type DeckFieldPatch = Partial<Pick<Deck, DeckDetailField | "tags" | "format">>;

/** A save of the deck's own fields that has not been answered. */
interface UnsavedDeckFields {
  readonly deckId: string;
  readonly patch: DeckFieldPatch;
  wasRefused: boolean;
}

/** Oldest first, so that the newest value of a field wins. */
const unsavedDeckFields = new Set<UnsavedDeckFields>();

/**
 * Saves the theme, the one field of the deck with a version: a theme another
 * tab changed is not replaced unseen (I-102 slice 2).
 */
function sendTheme(
  deckId: string,
  theme: unknown
): Promise<deckApi.VersionedAnswer> {
  return sendEdit(
    {
      deckId,
      subject: { part: "theme" },
      whilePaused: "held",
      savedIn: (deck) =>
        themeKey(deck.theme) === themeKey(theme) ? {} : undefined,
    },
    (target) => deckApi.updateDeckTheme(target, theme)
  );
}

/** Saves one of the deck's own fields. */
async function sendDeckField(
  deckId: string,
  part: DeckPart,
  patch: DeckFieldPatch
): Promise<void> {
  const save: UnsavedDeckFields = { deckId, patch, wasRefused: false };
  unsavedDeckFields.add(save);
  try {
    await ("theme" in patch
      ? sendTheme(deckId, patch.theme)
      : sendEdit(
          { deckId, subject: { part }, whilePaused: "held", repeatable: true },
          () => deckApi.updateDeck(deckId, patch),
          sendAtOnce
        ));
  } catch (error) {
    save.wasRefused = true;
    throw error;
  } finally {
    unsavedDeckFields.delete(save);
  }
}

/**
 * Reads a deck again to put it on screen, with the values of its own fields
 * that are still being saved: they may wait for minutes (`saving-pause.ts`),
 * and the older values the server holds would take them off the screen, then
 * be what the next tag is added to.
 */
async function readDeckAgain(deckId: string): Promise<Deck> {
  const savingBefore = [...unsavedDeckFields];
  const apiDeck = await deckApi.fetchDeck(deckId);
  // One saved during the read may be missing from what was read.
  const unsaved = [...new Set([...savingBefore, ...unsavedDeckFields])].filter(
    (save) => save.deckId === deckId && !save.wasRefused
  );
  return apiDeckToStoreDeck(
    unsaved.reduce<deckApi.ApiDeck>(
      (deck, { patch }) => ({ ...deck, ...patch }),
      apiDeck
    )
  );
}

/** The conflict message, translated by the toast container in the player's locale. */
const CONFLICT_TOAST = { key: "deck.sync.conflictReloaded" } as const;

/**
 * Why an undo waits: its change belongs to a deck the store no longer holds.
 * Translated by the toast container in the player's locale (I-04).
 */
const UNDO_NEEDS_ITS_DECK_TOAST = {
  key: "deck.undo.openOriginalDeck",
} as const;

/**
 * Puts the server's deck back on screen after a write was refused as stale,
 * and tells the player. The reload replaces the whole deck, version included,
 * so the next write carries the version the other tab left. The undo entries
 * of the deck go: they name rows the other tab may have replaced. When the
 * reload fails, the deck stays as the rollback left it, with no version to
 * vouch for, and the player is told to retry.
 *
 * @param deckId - the deck whose write was refused
 */
async function reloadAfterConflict(deckId: string): Promise<void> {
  try {
    const deck = await readDeckAgain(deckId);
    if (!useDeckStore.getState().decks[deckId]) return;
    useDeckStore.setState((state) => ({
      decks: { ...state.decks, [deckId]: deck },
      undoStack: state.undoStack.filter((action) => action.deckId !== deckId),
    }));
    useToastStore.getState().add("warning", CONFLICT_TOAST);
  } catch (err) {
    logger.error("Unexpected error", "reloadAfterConflict", err);
    useToastStore.getState().add("error", DECK_FAILURE_TOASTS.refresh);
  }
}

/**
 * The store without a deck the server no longer has, recording why it could
 * not be read.
 *
 * The builder shows "Deck not found", with the way back to the decks, for a
 * deck it does not hold whose open error is `not-found`: the state a failed
 * open already leaves (I-01). The undo entries name the deck's rows, so they
 * go with it.
 *
 * @param state - the store now
 * @param openError - the `not-found` reading of the server's refusal
 * @returns the slice of the store to set
 */
function withoutMissingDeck(
  state: DeckStore,
  openError: DeckOpenError
): Pick<DeckStore, "decks" | "undoStack" | "deckOpenError"> {
  const { [openError.deckId]: _missing, ...decks } = state.decks;
  return {
    decks,
    undoStack: state.undoStack.filter(
      (action) => action.deckId !== openError.deckId
    ),
    deckOpenError: openError,
  };
}

/**
 * Tells the player about a write the server did not save, once the caller
 * has rolled its change back. A write refused as stale (409) reloads the deck
 * and shows the conflict message in place of `message`; a write dropped by
 * that reload says nothing, since the refused write reported the conflict;
 * any other failure shows `message`, when there is one.
 *
 * @param deckId - the deck written
 * @param error - what the write threw
 * @param message - the failure toast for an ordinary failure, as words or a
 *   catalogue key; absent when the write has never reported one
 */
async function settleFailedWrite(
  deckId: string,
  error: unknown,
  message?: ToastMessage
): Promise<void> {
  if (error instanceof DroppedDeckWriteError) return;
  if (isStaleDeckRefusal(error)) {
    await deckWrites.recover(deckId, () => reloadAfterConflict(deckId));
    return;
  }
  reportFailure(message);
}

/**
 * Raises the error toast of a failure, when it has one.
 *
 * @param message - the toast, or `undefined` for a failure the screen already
 *   reports (a deck the server does not have shows "Deck not found")
 */
function reportFailure(message: ToastMessage | undefined): void {
  if (message !== undefined) useToastStore.getState().add("error", message);
}

/** The failures of writes made together, told to the player once. */
interface FailureGroup {
  /** Takes the place of {@link settleFailedWrite} for one write of the group. */
  readonly settleFailure: typeof settleFailedWrite;
  /**
   * Settles the group once its writes have: the stale refusal when there was
   * one (the writes behind it were dropped, not refused), else the first
   * failure that was not a drop. A deck the store no longer holds says nothing.
   *
   * @returns whether any write failed
   */
  readonly report: () => Promise<boolean>;
}

function groupFailures(deckId: string): FailureGroup {
  const failures: { error: unknown; message?: ToastMessage }[] = [];
  return {
    settleFailure: async (_deckId, error, message) => {
      failures.push({ error, message });
    },
    report: async () => {
      const told =
        failures.find(({ error }) => isStaleDeckRefusal(error)) ??
        failures.find(({ error }) => !(error instanceof DroppedDeckWriteError));
      if (told && useDeckStore.getState().decks[deckId]) {
        await settleFailedWrite(deckId, told.error, told.message);
      }
      return failures.length > 0;
    },
  };
}

/** A new deck card row the server did not save, and how the add that sent it reports that. */
interface RefusedCardRow {
  readonly deckId: string;
  readonly cardId: string;
  readonly error: unknown;
  readonly options: DeckCardAddOptions | undefined;
}

/**
 * Takes a new deck card row the server did not save back off the deck, then settles the failure
 * (`settleFailedWrite`): a write refused as stale reloads the deck, and any other failure raises
 * "Could not add card", unless the add was quiet. A deck the store no longer holds is left alone.
 */
async function takeBackRefusedCardRow({
  deckId,
  cardId,
  error,
  options,
}: RefusedCardRow): Promise<void> {
  if (!useDeckStore.getState().decks[deckId]) return;
  useDeckStore.setState((state) => ({
    decks: {
      ...state.decks,
      [deckId]: updateDeckCards(state.decks[deckId], (cards) =>
        withoutCard(cards, cardId)
      ),
    },
  }));
  const failureToast =
    options?.quiet === true ? undefined : DECK_FAILURE_TOASTS.cardAddition;
  await settleFailedWrite(deckId, error, failureToast);
}

/**
 * One single-row PATCH the store still sends itself (`updateCardQuantity`,
 * `swapCardPrinting`; DB-16 moves them into the deck client), with the deck
 * version this tab read beside its columns. A failure names the columns it
 * carried, for the log: `[patchCardRow:quantity] HTTP 500`.
 *
 * @returns the deck's new version, when the answer carries one
 * @throws DeckApiError when the server refuses (409 for a stale version) or fails the write
 */
async function patchCardRow(
  { deckId, expectedVersion }: deckApi.DeckWriteTarget,
  cardId: string,
  columns: Record<string, unknown>
): Promise<deckApi.VersionedAnswer> {
  if (isGuestDeckId(deckId)) return {};
  const response = await fetch(`/api/decks/${deckId}/cards/${cardId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...columns, expectedVersion }),
    signal: AbortSignal.timeout(deckApi.DECK_WRITE_TIMEOUT_MS),
  });
  if (!response.ok) {
    const context = `patchCardRow:${Object.keys(columns).join(",")}`;
    throw new DeckApiError(context, response.status);
  }
  return readAnsweredVersion(response);
}

/**
 * Writes the guest deck to this browser and says whether it was kept. Never
 * reads it back: a browser that refuses to store it holds an older deck, or none.
 */
function confirmGuestSave(deck: Deck | undefined): void {
  if (!deck) return;
  const toasts = useToastStore.getState();
  if (saveGuestDeck(deck)) toasts.add("success", DECK_NOTICE_TOASTS.saved);
  else toasts.add("error", DECK_FAILURE_TOASTS.guestNotKept);
}

/**
 * Puts the previous command zone back after a failed commander save and tells
 * the player, in the words the failure calls for, unless a later choice has
 * already replaced the failed attempt on screen.
 *
 * @param store - Store update and read
 * @param save - The attempt that just failed
 * @param error - What the save threw
 */
async function recoverCommanderSave(
  { set, get }: StoreAccess,
  save: FailedCommanderSave,
  error: unknown
): Promise<void> {
  if (!restoreCommanderAfterFailedSave(set, get(), save)) return;
  await settleFailedWrite(save.activeDeckId, error, DECK_FAILURE_TOASTS.commander);
}

/**
 * Reports whether any deck write is still in flight.
 *
 * Every save path shares this count so one finished request cannot hide
 * another request that is still running.
 *
 * @returns True while at least one mutation has not settled
 */
function hasPendingSaves(): boolean {
  return (
    pendingQuantityWrites.size > 0 ||
    pendingZoneWrites.size > 0 ||
    pendingNotesWrites.size > 0 ||
    pendingCategoryWrites.size > 0 ||
    deckDetailSaves.hasPending() ||
    pendingFormatWrites > 0 ||
    pendingBulkRemovals > 0 ||
    pendingCardAdditionsAndRemovals > 0 ||
    pendingOtherWrites > 0
  );
}

/**
 * Counts one more deck write in flight and raises `isSyncing`, for a write
 * that no other count follows.
 *
 * @param set - The store's update
 * @returns The call that counts the write settled and sets `isSyncing` from
 *   every count; call it once, in the write's `finally`
 */
function beginWrite(set: StoreApi<DeckStore>["setState"]): () => void {
  pendingOtherWrites += 1;
  set({ isSyncing: true });
  return () => {
    pendingOtherWrites -= 1;
    set({ isSyncing: hasPendingSaves() });
  };
}

/** How {@link DeckStore.addCard} adds a card. Every field has a default. */
export interface CardAddition {
  /**
   * Copies to add, cut to the room the copy limit leaves; one when omitted. An add that states
   * them also raises a basic land the zone already holds, which a single click never does.
   */
  readonly quantity?: number;
  /** The zone the card goes to; the main deck when omitted. */
  readonly zone?: DeckZone;
  /**
   * Who names this printing; `player-rule` when nobody does. The printing selector passes
   * `explicit`, an import `source` for a printing its decklist names: that printing is never
   * replaced (I-57 defect 1), and has a row of its own beside the card's other printings.
   */
  readonly printing?: PrintingChoice;
}

/**
 * What {@link DeckStore.addDeckCard} did with a card, so a caller that adds many can count them.
 *
 * - `added`: the deck holds the card: the server saved its new row, or the zone already held the
 *   card and took the copies that fit (that step reports its own failure).
 * - `refused`: the server did not confirm the new row (it refused it, or the request failed or timed
 *   out), so the store took it back off the deck.
 * - `not-sent`: nothing was sent and the deck is as it was: no deck is open, or the deck already
 *   holds every copy the format allows (CR 100.2a, CR 903.5b).
 */
export type DeckCardAddOutcome = "added" | "refused" | "not-sent";

/** How {@link DeckStore.addDeckCard} tells the player about a card the server refused. */
export interface DeckCardAddOptions {
  /**
   * True when the caller reports a refusal itself, as the AI deck wizard counts it in its
   * unfinished-deck notice (I-01 slice 5): the store raises no "Could not add card" toast, one per
   * card. A write refused as stale still reloads the deck and says so.
   */
  readonly quiet?: boolean;
  /**
   * The printing the player's rule gives the card, when the caller asked for its whole list. An
   * owned printing first when omitted, as before the rule.
   */
  readonly printing?: PrintingColumns;
}

/** How {@link DeckStore.moveCardToZone} moves a card when it is part of a larger change. */
export interface ZoneMoveOptions {
  /** The deck that holds the card; the open one when omitted. */
  readonly deckId?: string;
  /** False when the caller keeps the undo history itself. */
  readonly recordUndo?: boolean;
  /** Told of a failed save, once rolled back, in place of the usual toast. */
  readonly settleFailure?: typeof settleFailedWrite;
}

/** The copy {@link DeckStore.duplicateDeck} made: the deck to open, and the name to announce. */
export interface DuplicatedDeck {
  readonly id: string;
  readonly name: string;
}

export interface DeckStore {
  // State
  decks: Record<string, Deck>;
  activeDeckId: string | null;
  isSyncing: boolean;
  /** Whether edits wait because the site cannot save them; `saving-pause.ts` keeps it. */
  isSavingPaused: boolean;
  /** Why the last deck listing failed, in whole or in part, or null when it succeeded. */
  loadError: string | null;
  /** The player's decks missing from `decks`: a page of the last listing failed. 0 when all are there. */
  unlistedDeckCount: number;
  /** Whether the last listing came back whole: false until one has, as a deck opened by its address comes alone. */
  isLibraryWhole: boolean;
  /** Individual deck hydration failure, scoped to the deck being opened: missing or failed. */
  deckOpenError: DeckOpenError | null;

  // Undo stack
  undoStack: DeckAction[];
  undo: () => Promise<void>;

  // Enrichment sets (populated from hooks at app startup)
  gameChangerNames: Set<string>;
  bannedNames: Set<string>;
  /** The names the open deck's format bans as commander only; empty when it has none. */
  notAsCommanderNames: ReadonlySet<string>;

  // Enrichment setters
  setGameChangerNames: (names: Set<string>) => void;
  setBannedNames: (names: Set<string>) => void;
  setNotAsCommanderNames: (names: ReadonlySet<string>) => void;

  // View preferences
  searchViewMode: SearchViewMode;
  /** Lays the search results out and remembers the choice in this browser. */
  setSearchViewMode: (mode: SearchViewMode) => void;

  // Sort & group preferences
  sortField: SortField;
  sortDirection: SortDirection;
  groupBy: GroupBy;
  setSortField: (field: SortField) => void;
  setSortDirection: (dir: SortDirection) => void;
  setGroupBy: (groupBy: GroupBy) => void;
  setSortPreference: (pref: SortPreference) => void;

  // Deck management
  /**
   * Creates an account deck and makes it the active deck, unless
   * `opts.activate` is false. A guest gets the guest deck instead, under the
   * same rule.
   *
   * @param name - The deck's name
   * @param opts - `format`, Commander when left out; `isAIGenerated`;
   *   `idempotencyKey`, the same for every attempt at the same deck, so a
   *   retry after a lost answer opens the deck the server already stored;
   *   `activate`, true when left out: false leaves the active deck as it is,
   *   for a caller that opens the deck itself once it knows it still should
   *   (the AI deck wizard's save, I-02)
   * @returns The id of the new deck, or the guest deck's
   * @throws When the server refuses or fails the creation
   */
  createDeck: (
    name: string,
    opts?: {
      isAIGenerated?: boolean;
      format?: DeckFormat;
      idempotencyKey?: string;
      activate?: boolean;
    }
  ) => Promise<string>;
  /**
   * Copies a saved deck on the server, makes the copy the active deck and
   * reloads the listing. Raises no toast and words no name: the store has no
   * locale, so the caller names the copy and tells the player
   * (`useDeckDuplication`).
   *
   * @param id - the deck to copy
   * @param copyName - the copy's name, in the player's language; left out,
   *   the server names it `<name> (Copy)`
   * @returns the copy's id and its name, as the server set it
   * @throws DeckApiError when the server refuses or fails the copy, carrying
   *   its status; the fetch error when the network fails
   */
  duplicateDeck: (id: string, copyName?: string) => Promise<DuplicatedDeck>;
  /**
   * Deletes a saved deck on the server, then drops it from the store with its
   * undo history, and clears the active deck if it was this one. A deck the
   * server no longer has counts as deleted (`deleteOnServer`). Raises no
   * toast: the caller tells the player (`useDeckDeletion`).
   *
   * @returns `deleted`, or `alreadyDeleted` when the server answered 404
   * @throws DeckApiError when the server refuses or fails the delete for
   *   another reason, carrying its status; the fetch error when the network
   *   fails. The deck then stays as it was.
   */
  deleteDeck: (id: string) => Promise<DeckDeletion>;
  /**
   * Drops the guest deck from memory and from this browser, once an account
   * holds a copy. Memory goes first: the guest deck is written back to the
   * browser on every store change while it is held here.
   */
  forgetGuestDeck: () => void;
  renameDeck: (id: string, name: string) => Promise<void>;
  setActiveDeck: (id: string) => Promise<void>;
  /**
   * Makes the next `setActiveDeck(deckId)` read the deck from the server: the
   * held rows are dropped, as on a listing stub. For a write made outside the
   * store, such as adding a card to another deck from a row menu.
   *
   * @param deckId - a deck that is not open; one not held is left as it is
   */
  reloadDeckOnNextOpen: (deckId: string) => void;
  /**
   * Tells the store which account is signed in, so the deck that account had
   * open before a full page load opens again (I-37, issue #1851).
   *
   * Signed out (null), the remembered deck is forgotten. A deck already open,
   * such as the builder's deck from the URL, wins and is remembered instead.
   * A remembered deck that no longer opens for this player (deleted, or not
   * theirs) is forgotten silently: no toast, no open deck.
   *
   * @param accountId - the signed-in account's id, or null when signed out
   */
  syncOpenDeckWithAccount: (accountId: string | null) => Promise<void>;
  loadDecks: () => Promise<void>;

  // Deck description & tags
  updateDeckDescription: (deckId: string, description: string) => Promise<void>;
  addTag: (deckId: string, tag: string) => Promise<void>;
  removeTag: (deckId: string, tag: string) => Promise<void>;

  // Card management
  /** `printing` says who chooses the card's printing, here and below: the player's rule when omitted. */
  setCommander: (card: ScryfallCard, printing?: CommandZonePrinting) => Promise<void>;
  clearCommander: () => Promise<void>;
  setPartner: (card: ScryfallCard | null, printing?: CommandZonePrinting) => Promise<void>;
  setCompanion: (card: ScryfallCard | null, printing?: CommandZonePrinting) => Promise<void>;
  /**
   * Adds `card` to the active deck, or its copies to the row when its zone already holds the card.
   *
   * @param card - The card, as search, import or a suggestion found it
   * @param addition - The copies and the zone; one copy in the main deck when omitted
   * @returns What the add did; anything but `added` and `partly-added` means the deck did not
   *   change
   */
  addCard: (
    card: ScryfallCard,
    addition?: CardAddition
  ) => Promise<CardAdditionResult>;
  /**
   * Adds a deck card row as given (the AI deck wizard's import), or its copies to the row when its
   * zone already holds the card. A row the server refuses is taken back off the deck, and the player is
   * told, unless the add is `quiet`.
   *
   * @param card - The row to add; its quantity is cut to the copies the format still allows
   * @param options - Whether the caller reports a refusal itself; the store does when omitted
   * @returns What the add did; only `added` leaves the card in the deck
   */
  addDeckCard: (
    card: DeckCard,
    options?: DeckCardAddOptions
  ) => Promise<DeckCardAddOutcome>;
  removeCard: (cardId: string) => Promise<void>;
  updateCardCategory: (cardId: string, category: CardCategory) => Promise<void>;
  /**
   * Steps a row of the active deck by `delta` copies, from one copy to the room the format leaves.
   *
   * @returns Whether the server holds the row's new number; false when the row was not found, the
   *   step changed nothing, or the save failed (the store rolls it back and says so itself)
   */
  updateCardQuantity: (
    cardId: string,
    delta: number,
    options?: Pick<CopiesStep, "isPicked">
  ) => Promise<boolean>;
  promoteToCommander: (cardId: string) => Promise<void>;

  // Maybeboard management
  addToMaybeboard: (card: ScryfallCard) => Promise<void>;
  removeFromMaybeboard: (cardId: string) => Promise<void>;
  moveToMaybeboard: (cardId: string) => Promise<void>;
  moveToDeck: (cardId: string) => Promise<void>;
  swapCardPrinting: (
    cardId: string,
    printing: import("@/lib/scryfall/types").ScryfallCard
  ) => Promise<void>;
  updateCardNotes: (cardId: string, notes: string | null) => Promise<void>;
  moveCardToZone: (
    cardId: string,
    zone: DeckZone,
    options?: ZoneMoveOptions
  ) => Promise<void>;
  /**
   * Moves cards of the open deck together: one undo entry, one message for the
   * moves that failed, and one for the cards the copy limit kept in place.
   */
  bulkMoveToZone: (cardIds: readonly string[], zone: DeckZone) => Promise<void>;
  /**
   * Files cards of the open deck under a category together: one undo entry, one
   * message for the failures. A card already filed there is left out.
   *
   * @returns the copies of these cards the category holds once saved, the ones
   *   it held already included
   */
  bulkSetCategory: (
    cardIds: readonly string[],
    category: CardCategory
  ) => Promise<number>;
  /** Removes cards of the open deck together: one undo entry, one message for the failures. */
  bulkRemoveCards: (cardIds: readonly string[]) => Promise<void>;

  // Force save (sync) — triggers a full DB refresh for the active deck
  forceSave: () => Promise<void>;
  /**
   * Replace the open deck with the database copy.
   *
   * Used after a server-side rewrite (snapshot restore, package apply). The
   * deck listing must not be used for this: it keeps an already hydrated deck.
   *
   * @returns Resolves when the open deck matches the database, or the refresh failed.
   */
  reloadActiveDeck: () => Promise<void>;
  /**
   * Saves a bulk text edit of the open deck as one atomic server change.
   *
   * @param edit - the rows the edited text changes, and the cards it adds
   * @returns Resolves once the open deck matches the saved deck.
   * @throws When the server rejected the change; the deck is then unchanged.
   */
  applyBulkEdit: (edit: BulkEdit) => Promise<void>;

  // Deck settings
  setTargetBracket: (bracket: BracketLevel) => Promise<void>;
  setManualBracket: (bracket: BracketLevel | null) => Promise<void>;
  setBudget: (budget: number | null) => Promise<void>;
  /**
   * Saves the open deck's theme, `null` to remove it (I-102 slice 2).
   * Optimistic, as `setBudget`; the write is versioned, so a theme set over a
   * deck another tab changed reloads the deck instead.
   *
   * @param theme - a `DeckTheme`; the server reads it again
   */
  setTheme: (theme: unknown) => Promise<void>;
  /**
   * Switches the active deck to `format` and keeps every card (I-42
   * requirement 4.2). Optimistic, as `setBudget`: a failed save puts the
   * previous format back. A guest deck keeps the format in this browser.
   *
   * @param format - The format to switch to
   * @returns true once saved; false when there was no deck to switch or the
   *   save failed and the previous format is back
   */
  setFormat: (format: DeckFormat) => Promise<boolean>;

  // Computed getters
  getActiveDeck: () => Deck | null;
}

let latestDeckListRequest = 0;
const latestTagSaves = new Map<string, symbol>();
// Which deck the signed-in account has open, kept in this browser so a full
// page load opens it again (I-37, issue #1851).
const openDeckMemory = createOpenDeckMemory(browserStorage);

/** A tag save that may still need to be undone. */
interface FailedTagSave {
  readonly deckId: string;
  readonly request: symbol;
  /** The tags this attempt put on screen. */
  readonly attempted: readonly string[];
  /** The tags on screen before this attempt. */
  readonly previous: string[];
}

function haveSameTags(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

/**
 * Restores the tags that were on screen before a tag save failed, while that
 * attempt is still the latest tag edit of a deck that still exists.
 *
 * Every tag save sends the whole list, so a newer edit already carries this
 * attempt's change to the server. It is left alone and no error is shown.
 *
 * @param setDeckState - Store update used only when a rollback is required
 * @param state - Store snapshot taken when the save failed
 * @param save - The attempt that just failed
 * @returns Nothing. Updates the store and shows an error when the tags are restored.
 */
function restoreTagsAfterFailedSave(
  setDeckState: (partial: Pick<DeckStore, "decks">) => void,
  state: DeckStore,
  save: FailedTagSave,
): void {
  const currentDeck = state.decks[save.deckId];
  if (
    !currentDeck ||
    latestTagSaves.get(save.deckId) !== save.request ||
    !haveSameTags(currentDeck.tags, save.attempted)
  ) {
    return;
  }
  setDeckState({
    decks: {
      ...state.decks,
      [save.deckId]: { ...currentDeck, tags: save.previous },
    },
  });
  useToastStore.getState().add("error", DECK_FAILURE_TOASTS.tags);
}

/**
 * Shows a deck's new tag list at once, saves it, and puts the previous list
 * back if that save fails.
 *
 * @param set - Deck store update
 * @param get - Deck store snapshot
 * @param deck - The deck as it was before this edit
 * @param tags - The complete tag list to save
 * @param operation - Store action name, for the error log
 * @returns Resolves once the save has settled, whether or not it succeeded.
 */
/**
 * Shows a command zone on the active deck, before or after its save.
 *
 * @param set - Store update
 * @param deckId - Deck being changed
 * @param zone - The commander, partner and pairing to show
 */
function showCommandZone(
  set: StoreApi<DeckStore>["setState"],
  deckId: string,
  zone: CommandZone
): void {
  set((state) => ({
    decks: {
      ...state.decks,
      [deckId]: withLoadedCardCount({
        ...state.decks[deckId],
        ...zone,
        updatedAt: new Date(),
      }),
    },
  }));
}

/**
 * Sends one command-zone change, which the server stores in one transaction,
 * with the deck version this tab read, and gives the commander and partner on
 * screen their saved row ids. Rejects as the request does; the caller then
 * restores the zone it put on screen.
 *
 * @param set - Store update
 * @param deckId - Deck being changed
 * @param edit - The planned change
 * @returns The rows the server added and the deck's new version
 */
async function sendCommandZoneChange(
  set: StoreApi<DeckStore>["setState"],
  deckId: string,
  edit: CommandZoneEdit
): Promise<deckApi.CommandZoneSaved> {
  const saved = await sendEdit(
    { deckId, subject: { part: "commandZone" }, whilePaused: "refused" },
    ({ expectedVersion }) =>
      deckApi.changeCommandZone(deckId, {
        ...commandZoneRequest(edit),
        expectedVersion,
      })
  );
  set((state) => ({
    decks: withSavedCommandRows(state.decks, deckId, saved.cards),
  }));
  return saved;
}

/**
 * A card as the commander slot holds it: one copy, addressed by its printing
 * id until its row is saved, flagged from the store's Game Changer and banned
 * lists.
 *
 * @param card - The card as the search or the deck list holds it
 * @param lists - The open deck and the store's Game Changer and banned names
 * @returns The commander to show and to save
 */
function commanderCardOf(card: DeckCard, lists: OpenDeckLists): DeckCard {
  const printingId = card.scryfallId ?? card.id;
  return {
    ...withListedStatus(card, lists),
    id: printingId,
    scryfallId: printingId,
    category: "commander",
    quantity: 1,
    zone: "main",
    isMaybeboard: false,
  };
}

/**
 * The row of a card that takes a command slot, in the printing given for it and addressed by that
 * printing until it is saved.
 */
function commandRow(card: ScryfallCard, printing: CommandZonePrinting): DeckCard {
  const row = makeDeckCard(card);
  if (typeof printing === "object")
    return { ...inPrinting(row, printing), id: printing.scryfallId };
  return { ...row, printingSource: isPrintingNamed(printing) ? printing : undefined };
}

/** The store's update and read, for a helper that runs a whole save. */
interface StoreAccess {
  readonly set: StoreApi<DeckStore>["setState"];
  readonly get: () => DeckStore;
}

/** A save of one deck detail through the whole-deck PATCH. */
interface DeckDetailEdit<Field extends DeckDetailField> {
  readonly deckId: string;
  readonly field: Field;
  readonly value: Deck[Field];
  /** The same change, as the request carries it. */
  readonly patch: DeckFieldPatch;
  /** What a failure tells the player, while the deck is still held. */
  readonly failureToast: ToastMessage;
  /** The store action, for the log. */
  readonly action: string;
}

/** The decks map with one detail of one deck set, or the state itself when the deck is gone. */
function withDeckDetail<Field extends DeckDetailField>(
  state: Pick<DeckStore, "decks">,
  edit: Pick<DeckDetailEdit<Field>, "deckId" | "field" | "value">
): Pick<DeckStore, "decks"> {
  const deck = state.decks[edit.deckId];
  if (!deck) return state;
  return {
    decks: {
      ...state.decks,
      [edit.deckId]: { ...deck, [edit.field]: edit.value },
    },
  };
}

/**
 * Settles a failed detail save: the detail goes back to the newest value
 * still being saved, else to its last saved one (`deck-detail-saves.ts`),
 * unless a newer edit already replaced the failed value.
 */
function rollBackDeckDetail<Field extends DeckDetailField>(
  { set, get }: StoreAccess,
  edit: DeckDetailEdit<Field>,
  save: DetailSave<Deck[Field]>
): void {
  const deck = get().decks[edit.deckId];
  const rollback = save.failed(deck ? deck[edit.field] : edit.value);
  if (rollback.kind === "keep") return;
  set((state) => withDeckDetail(state, { ...edit, value: rollback.value }));
}

/**
 * Saves one deck detail optimistically. A failure rolls the detail back
 * (`rollBackDeckDetail`) and tells the player while the deck is still held;
 * the save indicator stays on until every running save has settled.
 *
 * @param store - Store update and read
 * @param edit - The deck, the detail, its new value and what a failure says
 */
async function saveDeckDetail<Field extends DeckDetailField>(
  store: StoreAccess,
  edit: DeckDetailEdit<Field>
): Promise<void> {
  const deck = store.get().decks[edit.deckId];
  if (!deck) return;
  const save = deckDetailSaves.begin({ ...edit, shown: deck[edit.field] });
  store.set((state) => ({
    decks: {
      ...state.decks,
      [edit.deckId]: {
        ...deck,
        [edit.field]: edit.value,
        updatedAt: new Date(),
      },
    },
  }));
  store.set({ isSyncing: true });
  try {
    await sendDeckField(edit.deckId, edit.field, edit.patch);
    save.succeeded();
  } catch (err) {
    logger.error("Unexpected error", edit.action, err);
    rollBackDeckDetail(store, edit, save);
    if (store.get().decks[edit.deckId]) {
      await settleFailedWrite(edit.deckId, err, edit.failureToast);
    }
  } finally {
    store.set({ isSyncing: hasPendingSaves() });
  }
}

/** {@link saveDeckDetail} on the open deck; nothing when no deck is open. */
async function saveActiveDeckDetail<Field extends DeckDetailField>(
  store: StoreAccess,
  edit: Omit<DeckDetailEdit<Field>, "deckId">
): Promise<void> {
  const { activeDeckId } = store.get();
  if (!activeDeckId) return;
  await saveDeckDetail(store, { ...edit, deckId: activeDeckId });
}

/**
 * Loads the deck the signed-in player had open before a full page load and
 * opens it, unless a deck was opened while it loaded. A deck that is gone for
 * this player is forgotten without a toast: the player did not ask to open it.
 */
async function reopenRememberedDeck(
  { set }: StoreAccess,
  deckId: string
): Promise<void> {
  try {
    const deck = apiDeckToStoreDeck(await deckApi.fetchDeck(deckId));
    set((state) => withReopenedDeck(state, deck));
  } catch (err) {
    if (noLongerOpens(err)) {
      openDeckMemory.forget(deckId);
      return;
    }
    logger.warn("Remembered deck did not open", "reopenRememberedDeck", err);
  }
}

/** A format save: the format written, and the one to restore if it fails. */
interface FormatChange {
  readonly deckId: string;
  readonly attempted: DeckFormat;
  readonly previous: DeckFormat;
}

/**
 * Puts the previous format back on a deck whose format save failed, unless a
 * later switch has already replaced the attempted one.
 */
function restoreFormat(
  set: StoreAccess["set"],
  { deckId, attempted, previous }: FormatChange
): void {
  set((state) => {
    const deck = state.decks[deckId];
    if (deck?.format !== attempted) return state;
    return {
      decks: { ...state.decks, [deckId]: { ...deck, format: previous } },
    };
  });
}

/**
 * Saves a format the store already shows, and restores the previous one when
 * the save fails. The cards are never touched: a switch only re-reads them
 * (I-42 requirement 4.2).
 *
 * @returns true once the server, or this browser for a guest deck, holds it
 */
async function saveFormat(
  { set }: StoreAccess,
  change: FormatChange
): Promise<boolean> {
  pendingFormatWrites += 1;
  set({ isSyncing: true });
  try {
    await sendDeckField(change.deckId, "format", { format: change.attempted });
    return true;
  } catch (err) {
    logger.error("Unexpected error", "setFormat", err);
    restoreFormat(set, change);
    return false;
  } finally {
    pendingFormatWrites -= 1;
    set({ isSyncing: hasPendingSaves() });
  }
}

/** A commander to seat, and the deck-list card it was promoted from, if any. */
interface CommanderSeat {
  /** The commander, from {@link commanderCardOf}. */
  readonly commander: DeckCard;
  /** The deck-list card the commander was promoted from; it leaves the list with the same request. */
  readonly promoted?: DeckCard;
}

/**
 * Refuses a card the deck's format bans as commander only, and says so (I-42 requirement 3.3).
 * Browser feedback: the server reports such a deck and never refuses the write (ADR 0009).
 *
 * @returns true when the card must stay out of the command zone
 */
function refusedAsCommander(
  { decks, notAsCommanderNames }: DeckStore,
  deckId: string,
  card: Pick<ScryfallCard, "name" | "legalities">
): boolean {
  const format = decks[deckId]?.format;
  if (!format || !isBannedAsCommander(format, card, notAsCommanderNames)) {
    return false;
  }
  useToastStore
    .getState()
    .add("warning", bannedAsCommanderToast(card.name, format));
  return true;
}

/** Lets the player undo a command-zone change, once it is saved and if it changed a card. */
function recordCommandZoneChange(
  set: StoreAccess["set"],
  change: Omit<CommandZoneChange, "type">
): void {
  if (holdsSameCards(change.from, change.to)) return;
  set((state) => ({
    undoStack: [...state.undoStack, { type: "SET_COMMAND_ZONE", ...change }],
  }));
}

/**
 * Seats a commander: the pairing it keeps or opens, the zone on screen, the
 * one request, and the rollback with its toast when the request fails.
 *
 * @param store - Store update and read
 * @param deckId - Deck being changed
 * @param seat - The commander, and the deck-list card it came from
 * @returns whether the server holds the new commander
 */
async function seatCommander(
  { set, get }: StoreAccess,
  deckId: string,
  { commander, promoted }: CommanderSeat
): Promise<boolean> {
  const previous = commandZoneOf(get().decks[deckId]);
  // CR 702.124: the partner stays only when the new commander can pair with it.
  const keptPairing = previous.partner
    ? pairCommanders(commander, previous.partner)
    : null;
  const pairingType = keptPairing ?? detectPairingType(commander);
  const attempted: CommandZone = {
    commander,
    pairingType,
    partner: keptPairing ? previous.partner : null,
  };
  const partnerLeaves = previous.partner !== null && attempted.partner === null;
  // Where the promoted card sat, so a failed save puts it back in place.
  const listedBefore = promoted ? uniqueDeckCards(get().decks[deckId]) : [];
  const followingCardIds = new Set(
    listedBefore
      .slice(listedBefore.findIndex((card) => card.id === promoted?.id) + 1)
      .map((card) => card.id)
  );

  if (isGameChangerInFormat(commander, get().decks[deckId].format)) {
    useToastStore
      .getState()
      .add("warning", commanderGameChangerToast(commander.name));
  }

  // Optimistic: the promoted card leaves the list as the new zone appears.
  set((state) => {
    const deck = state.decks[deckId];
    const listed = promoted
      ? updateDeckCards(deck, (cards) => withoutCard(cards, promoted.id))
      : deck;
    return {
      decks: {
        ...state.decks,
        [deckId]: withLoadedCardCount({ ...listed, ...attempted, updatedAt: new Date() }),
      },
    };
  });

  const settleWrite = beginWrite(set);
  try {
    const slots: CommandSlotEdit[] = [{ slot: "commander", card: commander }];
    if (partnerLeaves) slots.push({ slot: "partner", card: null });
    await sendCommandZoneChange(set, deckId, {
      slots,
      fields: {
        commanderId: commander.scryfallId ?? commander.id,
        // Denormalised so community discovery can match the slug in SQL
        commanderName: commander.name,
        pairingType,
        // A partner the new commander cannot keep leaves the record too
        ...(partnerLeaves ? { partnerId: null } : {}),
      },
      removeCardIds: promoted ? [promoted.id] : [],
    });
    const change = { deckId, from: previous, to: attempted, promoted };
    recordCommandZoneChange(set, change);
    return true;
  } catch (err) {
    logger.error("Unexpected error", "setCommander", err);
    if (promoted) {
      set((state) => {
        const deck = state.decks[deckId];
        return deck
          ? {
              decks: {
                ...state.decks,
                [deckId]: updateDeckCards(deck, (cards) =>
                  restoreRemovedCard(cards, promoted, followingCardIds)
                ),
              },
            }
          : state;
      });
    }
    await recoverCommanderSave({ set, get }, { activeDeckId: deckId, attempted, previous }, err);
    return false;
  } finally {
    settleWrite();
  }
}

async function saveDeckTags(
  set: StoreApi<DeckStore>["setState"],
  get: () => DeckStore,
  deck: Deck,
  tags: string[],
  operation: "addTag" | "removeTag",
): Promise<void> {
  const deckId = deck.id;
  const request = Symbol(operation);
  latestTagSaves.set(deckId, request);
  set((state) => ({
    decks: {
      ...state.decks,
      [deckId]: { ...state.decks[deckId], tags, updatedAt: new Date() },
    },
  }));
  const settleWrite = beginWrite(set);
  try {
    await sendDeckField(deckId, "tags", { tags });
  } catch (err) {
    logger.error("Unexpected error", operation, err);
    restoreTagsAfterFailedSave(set, get(), {
      deckId,
      request,
      attempted: tags,
      previous: deck.tags,
    });
  } finally {
    if (latestTagSaves.get(deckId) === request) latestTagSaves.delete(deckId);
    settleWrite();
  }
}

/** A row the deck holds, and the printing it changes to. */
interface PrintingSwap {
  readonly deckId: string;
  readonly previousCard: DeckCard;
  readonly columns: PrintingColumns;
  /** Told when the save fails; absent for a change the player did not press for. */
  readonly failureToast?: ToastMessage;
}

/**
 * Shows a row in another printing and saves it: the printing, its images and its price change
 * together (I-57 defect 2). A refused save gives the row its previous printing back, unless it has
 * changed to yet another one since.
 */
async function changePrinting(
  { set }: StoreAccess,
  { deckId, previousCard, columns, failureToast }: PrintingSwap
): Promise<void> {
  const { id: cardId } = previousCard;
  const updateRow = (update: (card: DeckCard) => DeckCard) =>
    set((state) => {
      const deck = state.decks[deckId];
      if (!deck) return state;
      const rows = <Card extends DeckCard | null>(cards: Card[]) =>
        cards.map((card) => (card?.id === cardId ? update(card) : card));
      const [commander, partner, companion] = rows([
        deck.commander,
        deck.partner,
        deck.companion,
      ]);
      const changed = { ...deck, commander, partner, companion };
      return { decks: { ...state.decks, [deckId]: updateDeckCards(changed, rows) } };
    });
  updateRow((card) => inPrinting(card, columns));
  const settleWrite = beginWrite(set);
  try {
    await sendChangedRow(deckId, {
      cardId,
      columns: { ...columns },
      whilePaused: failureToast ? undefined : "held",
    });
  } catch (err) {
    logger.error("Unexpected error", "swapCardPrinting", err);
    const { scryfallId, imageUri, artCropUri, price, printingSource, cardFaces } =
      previousCard;
    updateRow((card) =>
      card.scryfallId === columns.scryfallId && card.imageUri === columns.imageUri
        ? { ...card, scryfallId, imageUri, artCropUri, price, printingSource, cardFaces }
        : card
    );
    await settleFailedWrite(deckId, err, failureToast);
  } finally {
    settleWrite();
  }
}

/**
 * Gives a card just added the printing of the player's saved rule (I-57 slice 5), once its row is
 * saved in the printing it has: the add never waits, and nothing is lost when the page closes or the
 * server does not answer. The add's own undo entry names the row, so one undo takes it all back.
 *
 * A card of the command zone follows it too; an undo of its seat compares names, not printings.
 *
 * Left alone: a row removed since, or changed to another printing, as the player's own pick is; and
 * a printing the zone already holds in a row of its own.
 */
async function followPrintingRule(
  store: StoreAccess,
  deckId: string,
  added: DeckCard
): Promise<void> {
  if (isGuestDeckId(deckId)) return;
  try {
    const { printingByRule } = await import("@/lib/printing/ask-printing-rule");
    const columns = await printingByRule(deckId, added.name);
    const deck = store.get().decks[deckId];
    if (!columns || !deck) return;
    const rows = everyRow(deck);
    const previousCard = rows.find(
      ({ id, scryfallId, printingSource = "legacy" }) =>
        id === added.id &&
        scryfallId === added.scryfallId &&
        printingSource === (added.printingSource ?? "legacy")
    );
    const isHeldBeside = rows.some(
      ({ id, zone, scryfallId }) =>
        id !== added.id &&
        zone === previousCard?.zone &&
        scryfallId === columns.scryfallId
    );
    if (previousCard && !isHeldBeside)
      await changePrinting(store, { deckId, previousCard, columns });
  } catch (err) {
    // Its code did not load: the card keeps the printing it has.
    logger.warn("The printing rule was not followed", "followPrintingRule", err);
  }
}

/** A command slot, and the card its save sent. */
interface SavedSeat {
  readonly deckId: string;
  readonly slot: "commander" | "partner" | "companion";
  readonly card: DeckCard;
}

/** {@link followPrintingRule} for the card a command slot has just been saved with. */
function followRuleInSlot(
  store: StoreAccess,
  { deckId, slot, card: { scryfallId } }: SavedSeat
): void {
  // Read again: the save gave the card its row id, and another card may have the slot by now.
  const seated = store.get().decks[deckId]?.[slot];
  if (seated && seated.scryfallId === scryfallId)
    void followPrintingRule(store, deckId, seated);
}

type ChangeOf<Type extends DeckChange["type"]> = Extract<
  DeckChange,
  { type: Type }
>;

/** The store, and how a change that could not be taken back is told. */
interface UndoRun extends StoreAccess {
  readonly settleFailure: typeof settleFailedWrite;
}

/** Takes an added card back out of its deck. */
async function undoAddition(
  { set, get, settleFailure }: UndoRun,
  last: ChangeOf<"ADD_CARD">
): Promise<true | undefined> {
  // Undo add → remove card (skip recording in undo stack)
  const activeDeckId = last.deckId;
  if (!activeDeckId) return;
  const deck = get().decks[activeDeckId];
  const cards = deck ? uniqueDeckCards(deck) : [];
  const exactCard = cards.find(
    (candidate) => candidate.id === last.card.id
  );
  const nameMatches = exactCard
    ? []
    : cards.filter((candidate) => candidate.name === last.card.name);
  if (!exactCard && nameMatches.length > 1) {
    set((state) => ({ undoStack: [...state.undoStack, last] }));
    useToastStore
      .getState()
      .add("error", DECK_NOTICE_TOASTS.undoAmbiguousPrinting);
    return;
  }
  const card = exactCard ?? nameMatches[0];
  if (!card) return;
  set((state) => ({
    decks: {
      ...state.decks,
      [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) =>
        withoutCard(cards, card.id)
      ),
    },
  }));
  // Counted, so the commitment index reads again once the undo is saved.
  const settleWrite = beginWrite(set);
  try {
    await sendRemovedRow(activeDeckId, card);
  } catch (err) {
    logger.error("Unexpected error", "undo:ADD_CARD", err);
    if (!get().decks[activeDeckId]) return;
    set((state) => {
      const currentDeck = state.decks[activeDeckId];
      return {
        decks: currentDeck
          ? {
              ...state.decks,
              [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
                restoreUndoCard(cards, card)
              ),
            }
          : state.decks,
        undoStack: [...state.undoStack, last],
      };
    });
    await settleFailure(activeDeckId, err, DECK_FAILURE_TOASTS.undoAddition);
    return;
  } finally {
    settleWrite();
  }
  return true;
}

/** Puts a removed card back into its deck. */
async function undoRemoval(
  { set, get, settleFailure }: UndoRun,
  last: ChangeOf<"REMOVE_CARD">
): Promise<true | undefined> {
  // Undo remove → re-add card
  const activeDeckId = last.deckId;
  if (!activeDeckId) return;
  const deck = get().decks[activeDeckId];
  if (
    !deck ||
    uniqueDeckCards(deck).some((card) => card.id === last.card.id)
  )
    return;
  set((state) => ({
    decks: {
      ...state.decks,
      [activeDeckId]: updateDeckCards(
        state.decks[activeDeckId],
        (cards) => [...cards, last.card]
      ),
    },
  }));
  // Counted, so the commitment index reads again once the undo is saved.
  const settleWrite = beginWrite(set);
  try {
    const saved = await sendAddedRow(activeDeckId, restoredCardPayload(last.card));
    set((state) => {
      const currentDeck = state.decks[activeDeckId];
      if (!currentDeck) return state;
      return {
        decks: {
          ...state.decks,
          [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
            replaceUndoCardId(cards, last.card.id, saved.id)
          ),
        },
        undoStack: withRowRenamed(state.undoStack, last.card.id, saved.id),
      };
    });
  } catch (err) {
    logger.error("Unexpected error", "undo:REMOVE_CARD", err);
    if (!get().decks[activeDeckId]) return;
    set((state) => {
      const currentDeck = state.decks[activeDeckId];
      return {
        decks: currentDeck
          ? {
              ...state.decks,
              [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
                withoutCard(cards, last.card.id)
              ),
            }
          : state.decks,
        undoStack: [...state.undoStack, last],
      };
    });
    await settleFailure(activeDeckId, err, DECK_FAILURE_TOASTS.undoRemoval);
    return;
  } finally {
    settleWrite();
  }
  return true;
}

/** Sends a moved card back to the zone it came from. */
async function undoZoneMove(
  { set, get, settleFailure }: UndoRun,
  last: ChangeOf<"MOVE_ZONE">
): Promise<true | undefined> {
  const activeDeckId = last.deckId;
  const deck = get().decks[activeDeckId];
  if (!deck) return;
  const card = uniqueDeckCards(deck).find(
    (candidate) => candidate.id === last.cardId
  );
  if (!card) return;
  if (card.zone === last.from) return true;
  await get().moveCardToZone(last.cardId, last.from, {
    deckId: activeDeckId,
    recordUndo: false,
    settleFailure,
  });
  const updated = get().decks[activeDeckId];
  if (!updated) return;
  const restored = uniqueDeckCards(updated).find(
    (candidate) => candidate.id === last.cardId
  );
  if (restored?.zone !== last.from) {
    set((state) => ({ undoStack: [...state.undoStack, last] }));
    return;
  }
  return true;
}

/** A step of a row's copies, and whether the player can undo it. */
interface CopiesStep {
  readonly deckId: string;
  readonly cardId: string;
  /** The copies to add; negative to take some out. */
  readonly delta: number;
  /** False when the caller keeps the undo history itself, or leaves none. */
  readonly recordUndo: boolean;
  /** True when the player picked the row's own printing for these copies: the row records it. */
  readonly isPicked?: boolean;
}

/** The column a step writes beside the copies when the player picked the row's printing. */
const PICKED_PRINTING = { printingSource: "explicit" } as const;

/** The row of a deck the store holds, or undefined when either is gone. */
function heldRow(
  { get }: StoreAccess,
  deckId: string,
  cardId: string
): DeckCard | undefined {
  const deck = get().decks[deckId];
  return deck && uniqueDeckCards(deck).find((card) => card.id === cardId);
}

/** The deck state with one row at another number of copies. */
function withRowCopies(
  { decks }: Pick<DeckStore, "decks">,
  { deckId, cardId }: Pick<CopiesStep, "deckId" | "cardId">,
  quantity: number
): Pick<DeckStore, "decks"> {
  const setCopies = (cards: DeckCard[]) =>
    cards.map((card) => (card.id === cardId ? { ...card, quantity } : card));
  return {
    decks: { ...decks, [deckId]: updateDeckCards(decks[deckId], setCopies) },
  };
}

/** The decks once a row records that the player picked its printing; its copies stay as they are. */
function withPickedPrinting(
  { decks }: Pick<DeckStore, "decks">,
  { deckId, cardId }: Pick<CopiesStep, "deckId" | "cardId">
): Partial<Pick<DeckStore, "decks">> {
  const deck = decks[deckId];
  if (!deck) return {};
  const pick = (cards: DeckCard[]) =>
    cards.map((card) =>
      card.id === cardId ? { ...card, ...PICKED_PRINTING } : card
    );
  return { decks: { ...decks, [deckId]: updateDeckCards(deck, pick) } };
}

/**
 * Runs {@link DeckStore.updateCardQuantity} on any deck held: shows the new
 * number at once, then saves it after the row's steps still being saved. Only
 * the last of them rolls back, to the last number saved, and tells its failure;
 * the undo entry they share follows the number the server holds.
 *
 * @returns whether the server holds the new number
 */
async function stepCopies(
  store: StoreAccess,
  step: CopiesStep
): Promise<boolean> {
  const { set, get } = store;
  const { deckId, cardId, delta, recordUndo, isPicked } = step;
  const card = heldRow(store, deckId, cardId);
  if (!card) return false;
  const room = copyRoom(get().decks[deckId], card, card.zone);
  const newQty = steppedQuantity(card.quantity, delta, room);
  if (newQty === card.quantity) return false;

  const writeKey = `${deckId}:${cardId}`;
  const previousWrite = pendingQuantityWrites.get(writeKey);
  const recorded = recordUndo
    ? withCopiesStep(get().undoStack, previousWrite?.change, {
        type: "SET_QUANTITY",
        deckId,
        cardId,
        from: card.quantity,
        to: newQty,
      })
    : undefined;
  set((state) => ({
    ...withRowCopies(state, step, newQty),
    undoStack: recorded?.stack ?? state.undoStack,
    isSyncing: true,
  }));
  const write: PendingQuantityWrite = {
    confirmedQuantity: previousWrite?.confirmedQuantity ?? card.quantity,
    change: recorded?.change,
    promise: Promise.resolve(),
  };
  pendingQuantityWrites.set(writeKey, write);
  write.promise = (async () => {
    await previousWrite?.promise;
    try {
      await sendChangedRow(deckId, {
        cardId,
        columns: { quantity: newQty, ...(isPicked && PICKED_PRINTING) },
      });
      write.confirmedQuantity = newQty;
      if (isPicked) set((state) => withPickedPrinting(state, step));
    } catch (err) {
      logger.error("Unexpected error", "updateCardQuantity", err);
      if (pendingQuantityWrites.get(writeKey) === write) {
        if (heldRow(store, deckId, cardId)?.quantity === newQty) {
          set((state) => withRowCopies(state, step, write.confirmedQuantity));
        }
        await settleFailedWrite(deckId, err, DECK_FAILURE_TOASTS.cardQuantity);
      }
    } finally {
      const lastWrite = pendingQuantityWrites.get(writeKey);
      if (lastWrite === write) {
        pendingQuantityWrites.delete(writeKey);
        set((state) => ({
          undoStack: withCopiesSaved(
            state.undoStack,
            write.change,
            write.confirmedQuantity
          ),
          isSyncing: hasPendingSaves(),
        }));
      } else if (lastWrite) {
        lastWrite.confirmedQuantity = write.confirmedQuantity;
      }
    }
  })();
  await write.promise;
  return write.confirmedQuantity === newQty;
}

/**
 * Gives a row back the copies it had before a change of them, as far as the
 * format's copy limit allows, which the player is told when it stops short. A
 * row removed since, or at another number since, is left as it is.
 */
async function undoCopies(
  store: StoreAccess,
  last: CopiesChange
): Promise<true | undefined> {
  const { deckId, cardId, from, to } = last;
  const row = heldRow(store, deckId, cardId);
  if (row?.quantity !== to || from === to) return;
  // CR 100.2a, CR 903.5b: an import may hold more copies than a step can add.
  const room = copyRoom(store.get().decks[deckId], row, row.zone);
  const reached = steppedQuantity(to, from - to, room);
  const step = { deckId, cardId, delta: from - to, recordUndo: false };
  if (reached !== to && !(await stepCopies(store, step))) {
    if (heldRow(store, deckId, cardId)?.quantity === to) {
      store.set((state) => ({ undoStack: [...state.undoStack, last] }));
    }
    return;
  }
  if (reached === from) return true;
  useToastStore.getState().add("warning", DECK_NOTICE_TOASTS.undoCopyLimit);
}

/** One card to file under a category, and who hears of a failed save. */
interface CategorySave {
  readonly deckId: string;
  readonly cardId: string;
  readonly category: CardCategory;
  /** Told of the failed save, once rolled back. */
  readonly settleFailure: typeof settleFailedWrite;
}

/**
 * Files one card under a category, on screen at once and on the server after
 * the changes of its category still being saved. Only the last of them rolls
 * back and tells its failure: the player has moved on from the others.
 *
 * @returns whether the server took this category
 */
async function saveCardCategory(
  { set, get }: StoreAccess,
  { deckId, cardId, category, settleFailure }: CategorySave
): Promise<boolean> {
  const deck = get().decks[deckId];
  const previousCard =
    deck && uniqueDeckCards(deck).find((card) => card.id === cardId);
  if (!previousCard) return false;
  const key = `${deckId}:${cardId}`;
  const pending = pendingCategoryWrites.get(key) ?? {
    confirmedCategory: previousCard.category,
    tail: Promise.resolve(),
  };
  pendingCategoryWrites.set(key, pending);

  set((state) => ({
    isSyncing: true,
    decks: {
      ...state.decks,
      [deckId]: updateDeckCards(state.decks[deckId], (cards) =>
        cards.map((c) => (c.id === cardId ? { ...c, category } : c))
      ),
    },
  }));

  const write = pending.tail.then(async () => {
    try {
      await sendChangedRow(
        deckId,
        { cardId, columns: { category } },
        (target) => deckApi.updateCardCategory(target, cardId, category)
      );
      pending.confirmedCategory = category;
      return true;
    } catch (err) {
      logger.error("Unexpected error", "updateCardCategory", err);
      if (pending.tail !== write) return false;
      set((state) => {
        const currentDeck = state.decks[deckId];
        if (!currentDeck) return state;
        return {
          decks: {
            ...state.decks,
            [deckId]: updateDeckCards(currentDeck, (cards) =>
              restoreCardCategory(
                cards,
                cardId,
                category,
                pending.confirmedCategory
              )
            ),
          },
        };
      });
      await settleFailure(deckId, err, DECK_FAILURE_TOASTS.cardCategory);
      return false;
    } finally {
      if (pending.tail === write) {
        pendingCategoryWrites.delete(key);
        set({ isSyncing: hasPendingSaves() });
      }
    }
  });
  pending.tail = write;
  return write;
}

/** Runs {@link DeckStore.bulkSetCategory}. */
async function setCategoryTogether(
  store: StoreAccess,
  cardIds: readonly string[],
  category: CardCategory
): Promise<number> {
  const { activeDeckId: deckId, decks } = store.get();
  if (!deckId || !decks[deckId]) return 0;
  const ids = new Set(cardIds);
  const asked = uniqueDeckCards(decks[deckId]).filter(({ id }) => ids.has(id));
  const changed = asked.filter((card) => card.category !== category);
  if (changed.length === 0) return copiesOf(asked);
  const batch = recategorizationOf(deckId, changed, category);
  store.set((state) => ({ undoStack: [...state.undoStack, batch] }));

  const failures = groupFailures(deckId);
  const { settleFailure } = failures;
  const refusedIds = new Set<string>();
  await Promise.all(
    changed.map(async ({ id: cardId }) => {
      const save = { deckId, cardId, category, settleFailure };
      if (!(await saveCardCategory(store, save))) refusedIds.add(cardId);
    })
  );
  store.set((state) => ({
    undoStack: withoutRefusedChanges(state.undoStack, batch, refusedIds),
  }));
  await failures.report();
  return copiesOf(asked.filter(({ id }) => !refusedIds.has(id)));
}

/**
 * Files a card back under the category it had, unless the player filed it
 * elsewhere or removed it since: that later choice stays.
 */
async function undoCategoryChange(
  store: UndoRun,
  last: ChangeOf<"SET_CATEGORY">
): Promise<true | undefined> {
  const { deckId, cardId, from, to } = last;
  const isStillFiledThere = () => {
    const deck = store.get().decks[deckId];
    return (
      deck !== undefined &&
      uniqueDeckCards(deck).some(
        (card) => card.id === cardId && card.category === to
      )
    );
  };
  if (!isStillFiledThere()) return;
  const saved = await saveCardCategory(store, {
    deckId,
    cardId,
    category: from,
    settleFailure: store.settleFailure,
  });
  if (saved) return true;
  if (isStillFiledThere()) {
    store.set((state) => ({ undoStack: [...state.undoStack, last] }));
  }
}

/**
 * Takes one change back, on screen and on the server. A change the server
 * refuses goes back on the undo stack, and the player is told.
 *
 * @returns true once it is taken back; undefined when it was refused, or when
 *   nothing of it was left to take back
 */
function undoChange(
  store: UndoRun,
  change: DeckChange
): Promise<true | undefined> {
  switch (change.type) {
    case "ADD_CARD":
      return undoAddition(store, change);
    case "REMOVE_CARD":
      return undoRemoval(store, change);
    case "MOVE_ZONE":
      return undoZoneMove(store, change);
    case "SET_QUANTITY":
      return undoCopies(store, change);
    case "SET_CATEGORY":
      return undoCategoryChange(store, change);
  }
  const _exhaustive: never = change;
  return _exhaustive;
}

/** The copies, in the deck now, of the rows these changes are about. */
function copiesChanged(deck: Deck, changes: readonly DeckChange[]): number {
  const ids = new Set(changes.map(changedCardId));
  return copiesOf(uniqueDeckCards(deck).filter((card) => ids.has(card.id)));
}

/**
 * Takes back every change of a batch, together. The ones that could not be
 * taken back stay on the undo stack as one entry, and the player is told once.
 *
 * @returns true once something was taken back and nothing is left
 */
async function undoBatch(
  store: StoreAccess,
  batch: ChangeBatch
): Promise<true | undefined> {
  const failures = groupFailures(batch.deckId);
  const run = { ...store, settleFailure: failures.settleFailure };
  const undone = await Promise.all(
    batch.changes.map((change) => undoChange(run, change))
  );
  const left = withLeftOversTogether(store.get().undoStack, batch);
  store.set({ undoStack: left.stack });
  if (await failures.report()) return;
  const deck = store.get().decks[batch.deckId];
  if (deck && left.changes.length > 0) {
    // Nothing failed, so the copy limit kept them (`moveExceedsCopyLimit`).
    const total = copiesChanged(deck, batch.changes);
    useToastStore
      .getState()
      .add(
        "warning",
        partlyMovedToast(total - copiesChanged(deck, left.changes), total)
      );
    return;
  }
  return undone.includes(true) ? true : undefined;
}

/**
 * Saves a set of row changes in one request and shows the deck it answers.
 *
 * @returns whether the store still holds the deck
 * @throws whatever refused or failed the write
 */
async function saveCardChanges(
  { set, get }: StoreAccess,
  deckId: string,
  changes: deckApi.DeckCardChanges
): Promise<boolean> {
  const saved = await deckWrites.send(deckId, ({ expectedVersion }) =>
    deckApi.applyCardChanges(deckId, { ...changes, expectedVersion })
  );
  if (!get().decks[deckId]) return false;
  set((state) => ({
    decks: { ...state.decks, [deckId]: apiDeckToStoreDeck(saved) },
  }));
  return true;
}

/** An undo the server does in one request. */
type OneRequestUndo = PrintingBatch | AppliedChangeSetEntry;

/**
 * Runs an undo made of one request. A failure leaves the entry on the undo stack, to be tried again.
 *
 * @param takeBack - sends it; true when the player is told that the undo is done
 */
async function undoInOneRequest(
  store: StoreAccess,
  last: OneRequestUndo,
  takeBack: () => Promise<true | undefined>
): Promise<true | undefined> {
  const { deckId, type } = last;
  const settleWrite = beginWrite(store.set);
  try {
    return await takeBack();
  } catch (err) {
    logger.error("Unexpected error", `undo:${type}`, err);
    if (!store.get().decks[deckId]) return;
    store.set((state) => ({ undoStack: [...state.undoStack, last] }));
    await settleFailedWrite(deckId, err, DECK_FAILURE_TOASTS.cardPrinting);
  } finally {
    settleWrite();
  }
}

/**
 * Gives the rows of a Bulk Edit the printings they had, in one request. A row
 * removed since, or changed to yet another printing, is left as it is.
 */
const undoPrintings = (store: StoreAccess, last: PrintingBatch) =>
  undoInOneRequest(store, last, async () => {
    const { printingsUndoRequest } = await import("./bulk-edit-request");
    const { deckId, changes } = last;
    const request = printingsUndoRequest(store.get().decks[deckId], changes);
    if (!request) return;
    await saveCardChanges(store, deckId, request);
    return true;
  });

/**
 * Has the server take a reviewed change set back, then shows the deck it saved. The cards the player
 * has changed since stay as they are, and are named.
 */
const undoChangeSet = (store: StoreAccess, last: AppliedChangeSetEntry) =>
  undoInOneRequest(store, last, async () => {
    const { takeChangeSetBack } = await import("./change-set-undo");
    const { deckId } = last;
    let kept: readonly string[] = [];
    const saved = await deckWrites.send(deckId, async ({ expectedVersion }) => {
      kept = await takeChangeSetBack({ ...last, expectedVersion });
      return readDeckAgain(deckId);
    });
    if (!store.get().decks[deckId]) return;
    store.set((state) => ({ decks: { ...state.decks, [deckId]: saved } }));
    if (kept.length === 0) return true;
    useToastStore.getState().add("info", undonePartlyToast(kept));
  });

/**
 * Puts the command zone back as it was before a change, in one request. Once the zone holds other
 * cards than the change left there, nothing of it is left to take back.
 */
async function undoCommandZone(
  store: StoreAccess,
  last: CommandZoneChange
): Promise<true | undefined> {
  const { set, get } = store;
  const { deckId } = last;
  const previous = commandZoneOf(get().decks[deckId]);
  if (!holdsSameCards(previous, last.to)) return;
  const attempted = zoneToRestore(last.from);
  showCommandZone(set, deckId, attempted);
  const settleWrite = beginWrite(set);
  try {
    await sendCommandZoneChange(set, deckId, commandZoneEditOf(attempted));
  } catch (err) {
    logger.error("Unexpected error", "undo:SET_COMMAND_ZONE", err);
    if (!get().decks[deckId]) return;
    set((state) => ({ undoStack: [...state.undoStack, last] }));
    await recoverCommanderSave(
      store,
      { activeDeckId: deckId, attempted, previous },
      err
    );
    return;
  } finally {
    settleWrite();
  }
  if (!last.promoted) return true;
  // A second request: refused, it stays on the undo stack as the card's own removal.
  return undoRemoval(
    { ...store, settleFailure: settleFailedWrite },
    { type: "REMOVE_CARD", deckId, card: last.promoted }
  );
}

/** Undo pressed again waits for the undo before it: {@link undoLastChange} says why. */
const undosInTurn = oneAtATime();

/** Takes one entry of the undo stack back, whatever it holds. */
function undoEntry(
  store: StoreAccess,
  entry: DeckAction
): Promise<true | undefined> {
  if (entry.type === "BATCH") return undoBatch(store, entry);
  if (entry.type === "SET_PRINTINGS") return undoPrintings(store, entry);
  if (entry.type === "SET_COMMAND_ZONE") return undoCommandZone(store, entry);
  if (entry.type === "CHANGE_SET") return undoChangeSet(store, entry);
  return undoChange({ ...store, settleFailure: settleFailedWrite }, entry);
}

/**
 * Takes back the last entry of the undo stack, for {@link DeckStore.undo}.
 *
 * Runs one at a time: an undone removal comes back as a new row, and the entry
 * under it can only name that row once the server has answered its id.
 */
async function undoLastChange({ set, get }: StoreAccess): Promise<void> {
  const { undoStack } = get();
  if (undoStack.length === 0) return;
  const last = undoStack.at(-1);
  if (!last) return;
  if (!get().decks[last.deckId]) {
    useToastStore.getState().add("error", UNDO_NEEDS_ITS_DECK_TOAST);
    return;
  }
  // Pop the action
  set((s) => ({ undoStack: s.undoStack.slice(0, -1) }));

  const applied = await undoEntry({ set, get }, last);
  if (!applied) return;
  if (!get().decks[last.deckId]) return;
  useToastStore.getState().add("info", DECK_NOTICE_TOASTS.undoApplied);
}

/** Runs {@link DeckStore.bulkMoveToZone}. */
async function moveCardsTogether(
  { set, get }: StoreAccess,
  cardIds: readonly string[],
  zone: DeckZone
): Promise<void> {
  const { activeDeckId: deckId, decks } = get();
  if (!deckId || !decks[deckId]) return;
  const asked = new Set(cardIds);
  const leaving = uniqueDeckCards(decks[deckId]).filter(
    (card) => asked.has(card.id) && card.zone !== zone
  );
  const failures = groupFailures(deckId);
  const refusedIds = new Set<string>();
  const writes = leaving.map(({ id }) =>
    get().moveCardToZone(id, zone, {
      recordUndo: false,
      settleFailure: (...failure) => {
        refusedIds.add(id);
        return failures.settleFailure(...failure);
      },
    })
  );

  // Every move shows before its save, so a card still in its zone was kept
  // there by the copy limit (`moveExceedsCopyLimit`).
  const arrived = new Set(
    uniqueDeckCards(get().decks[deckId])
      .filter((card) => card.zone === zone)
      .map((card) => card.id)
  );
  const moved = leaving.filter((card) => arrived.has(card.id));
  const batch = moveOf(deckId, moved, zone);
  if (moved.length > 0) {
    set((state) => ({ undoStack: [...state.undoStack, batch] }));
  }
  if (moved.length < leaving.length) {
    useToastStore
      .getState()
      .add("warning", partlyMovedToast(copiesOf(moved), copiesOf(leaving)));
  }

  await Promise.all(writes);
  set((state) => ({
    undoStack: withoutRefusedChanges(state.undoStack, batch, refusedIds),
  }));
  await failures.report();
}

export const useDeckStore = create<DeckStore>()((set, get) => ({
  decks: {},
  activeDeckId: null,
  isSyncing: false,
  isSavingPaused: false,
  loadError: null,
  unlistedDeckCount: 0,
  isLibraryWhole: false,
  deckOpenError: null,
  undoStack: [],
  gameChangerNames: new Set<string>(),
  bannedNames: new Set<string>(),
  notAsCommanderNames: new Set<string>(),
  searchViewMode: "grid",

  // Sort & group — initialised from localStorage for persistence
  ...((): Pick<DeckStore, "sortField" | "sortDirection" | "groupBy"> => {
    const pref = loadSortPreference();
    return {
      sortField: pref.sortField,
      sortDirection: pref.sortDirection,
      groupBy: pref.groupBy,
    };
  })(),

  setGameChangerNames: (names) =>
    set((state) =>
      setsContainSameValues(state.gameChangerNames, names)
        ? state
        : { gameChangerNames: names }
    ),
  setBannedNames: (names) =>
    set((state) =>
      setsContainSameValues(state.bannedNames, names)
        ? state
        : { bannedNames: names }
    ),
  setNotAsCommanderNames: (names) => set({ notAsCommanderNames: names }),
  setSearchViewMode: (mode) => {
    set({ searchViewMode: mode });
    storeSearchViewMode(mode);
  },

  setSortField: (field) => {
    set({ sortField: field });
    const { sortDirection, groupBy } = get();
    saveSortPreference({ sortField: field, sortDirection, groupBy });
  },
  setSortDirection: (dir) => {
    set({ sortDirection: dir });
    const { sortField, groupBy } = get();
    saveSortPreference({ sortField, sortDirection: dir, groupBy });
  },
  setGroupBy: (groupBy) => {
    set({ groupBy });
    const { sortField, sortDirection } = get();
    saveSortPreference({ sortField, sortDirection, groupBy });
  },
  setSortPreference: (pref) => {
    set({
      sortField: pref.sortField,
      sortDirection: pref.sortDirection,
      groupBy: pref.groupBy,
    });
    saveSortPreference(pref);
  },

  undo: () => undosInTurn(() => undoLastChange({ set, get })),

  forceSave: async () => {
    const { activeDeckId } = get();
    if (!activeDeckId) return;
    if (isGuestDeckId(activeDeckId)) {
      confirmGuestSave(get().decks[activeDeckId]);
      return;
    }
    // Reading the deck back now would take the waiting edits off the screen and
    // call the deck saved: the player's order to save sends them again instead.
    if (deckWriteKeeper()?.retry()) return;
    set({ isSyncing: true });
    try {
      const apiDeck = await deckApi.fetchDeck(activeDeckId);
      if (!get().decks[activeDeckId]) return;
      const fullDeck = apiDeckToStoreDeck(apiDeck);
      set((state) => ({
        decks: { ...state.decks, [activeDeckId]: fullDeck },
      }));
      useToastStore.getState().add("success", DECK_NOTICE_TOASTS.saved);
    } catch (err) {
      logger.error("Unexpected error", "forceSave", err);
      if (!get().decks[activeDeckId]) return;
      useToastStore.getState().add("error", DECK_FAILURE_TOASTS.refresh);
    } finally {
      set({ isSyncing: hasPendingSaves() });
    }
  },

  reloadActiveDeck: async () => {
    const { activeDeckId } = get();
    if (!activeDeckId) return;
    set({ isSyncing: true });
    try {
      const fullDeck = await readDeckAgain(activeDeckId);
      if (!get().decks[activeDeckId]) return;
      set((state) => ({
        decks: { ...state.decks, [activeDeckId]: fullDeck },
        // The previous undo entries name cards that the server just replaced.
        undoStack: state.undoStack.filter(
          (action) => action.deckId !== activeDeckId
        ),
      }));
    } catch (err) {
      logger.error("Unexpected error", "reloadActiveDeck", err);
      if (!get().decks[activeDeckId]) return;
      const openError = deckOpenErrorFrom(activeDeckId, err);
      if (openError.kind === "not-found") {
        // Deleted elsewhere: drop the rows held so the builder shows "Deck not found", as on open.
        set((state) => withoutMissingDeck(state, openError));
        return;
      }
      useToastStore.getState().add("error", DECK_FAILURE_TOASTS.refresh);
    } finally {
      set({ isSyncing: hasPendingSaves() });
    }
  },

  applyBulkEdit: async (edit) => {
    const lists = get();
    const { activeDeckId } = lists;
    if (!activeDeckId) return;
    const settleWrite = beginWrite(set);
    try {
      const { bulkEditRequest } = await import("./bulk-edit-request");
      const request = await bulkEditRequest(edit, {
        deckId: activeDeckId,
        rowToAdd: (card, choice) => rowToAdd(lists, card, choice),
        commandRow: (card, printing) =>
          withListedStatus(commandRow(card, printing), lists),
      });
      if (!(await saveCardChanges({ set, get }, activeDeckId, request))) return;
      const { printingChanges: changes } = edit;
      set((state) => ({
        // Earlier entries name rows the edit may have removed or re-added.
        undoStack: [
          ...state.undoStack.filter((action) => action.deckId !== activeDeckId),
          ...(changes.length > 0
            ? [{ type: "SET_PRINTINGS" as const, deckId: activeDeckId, changes }]
            : []),
        ],
      }));
    } catch (err) {
      // The bulk edit is not optimistic, so there is nothing to roll back; the
      // dialog shows the failure. A stale copy still reloads the deck here.
      await settleFailedWrite(activeDeckId, err);
      throw err;
    } finally {
      settleWrite();
    }
  },

  // Load the whole deck library from the DB (lightweight: only commander/partner/companion + card count)
  loadDecks: async () => {
    const requestId = ++latestDeckListRequest;
    set({ isSyncing: true });
    try {
      const reading = await readDeckLibrary((page) =>
        deckApi.fetchDecks(page, DECK_LISTING_MAX_PAGE_SIZE)
      );
      if (requestId !== latestDeckListRequest) return;

      if (reading.kind === "partial")
        logger.error("Some decks were not listed", "loadDecks", reading.error);
      set((state) => libraryAfterReading(state.decks, reading));
    } catch (err) {
      if (requestId !== latestDeckListRequest) return;
      // Record the failure as well as logging it. Swallowing it left the page
      // rendering "No decks yet" after a 500 — an outage disguised as an empty
      // account, with no way for the user to tell the difference or retry.
      logger.error("Unexpected error", "loadDecks", err);
      set({
        loadError: listingFailure(err),
      });
    } finally {
      if (requestId === latestDeckListRequest)
        set({ isSyncing: hasPendingSaves() });
    }
  },

  createDeck: async (name, opts) => {
    const activate = opts?.activate !== false;
    if (isGuestDeckId(get().activeDeckId ?? "")) {
      if (activate) await get().setActiveDeck(GUEST_DECK_ID);
      return GUEST_DECK_ID;
    }

    const settleWrite = beginWrite(set);
    try {
      const apiDeck = await deckApi.createDeck(name, {
        isAIGenerated: opts?.isAIGenerated,
        format: opts?.format,
        idempotencyKey: opts?.idempotencyKey,
      });
      const deck = createEmptyDeck(apiDeck.id, apiDeck.name, opts?.format);
      deck.createdAt = new Date(apiDeck.createdAt);
      deck.updatedAt = new Date(apiDeck.updatedAt);
      deck.isAIGenerated = apiDeck.isAIGenerated ?? false;
      set((state) => ({
        decks: { ...state.decks, [apiDeck.id]: deck },
        activeDeckId: activate ? apiDeck.id : state.activeDeckId,
      }));
      return apiDeck.id;
    } finally {
      settleWrite();
    }
  },

  deleteDeck: async (id: string) => {
    const settleWrite = beginWrite(set);
    try {
      const deletion = await deleteOnServer(() => deckApi.deleteDeck(id));
      set((state) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars -- destructuring to omit the deleted deck from state
        const { [id]: _removed, ...rest } = state.decks;
        return {
          decks: rest,
          activeDeckId: state.activeDeckId === id ? null : state.activeDeckId,
          undoStack: state.undoStack.filter((action) => action.deckId !== id),
        };
      });
      return deletion;
    } finally {
      settleWrite();
    }
  },

  forgetGuestDeck: () => {
    set((state) => {
      const { [GUEST_DECK_ID]: _guest, ...rest } = state.decks;
      return {
        decks: rest,
        activeDeckId:
          state.activeDeckId === GUEST_DECK_ID ? null : state.activeDeckId,
        undoStack: state.undoStack.filter(
          (action) => action.deckId !== GUEST_DECK_ID
        ),
      };
    });
    clearGuestDeck();
  },

  reloadDeckOnNextOpen: (deckId: string) => {
    set((state) => ({ decks: withDeckToReload(state.decks, deckId) }));
  },

  syncOpenDeckWithAccount: async (accountId) => {
    const rememberedDeckId = openDeckMemory.follow(
      accountId,
      get().activeDeckId
    );
    if (rememberedDeckId)
      await reopenRememberedDeck({ set, get }, rememberedDeckId);
  },

  duplicateDeck: async (id: string, copyName?: string) => {
    const settleWrite = beginWrite(set);
    try {
      const copy = await deckApi.duplicateDeck(id, copyName);
      // Set new deck as active before reloading
      set({ activeDeckId: copy.id });
      await get().loadDecks();
      return { id: copy.id, name: copy.name };
    } finally {
      settleWrite();
    }
  },

  renameDeck: (id: string, name: string) =>
    saveDeckDetail({ set, get }, {
      deckId: id,
      field: "name",
      value: name,
      patch: { name },
      failureToast: DECK_FAILURE_TOASTS.rename,
      action: "renameDeck",
    }),

  setActiveDeck: async (id: string) => {
    if (isGuestDeckId(id)) {
      // A browser that blocks storage holds the deck in memory only.
      const guestDeck =
        loadGuestDeck() ?? get().decks[GUEST_DECK_ID] ?? createGuestDeck();
      set((state) => ({
        activeDeckId: GUEST_DECK_ID,
        decks: { ...state.decks, [GUEST_DECK_ID]: guestDeck },
      }));
      saveGuestDeck(guestDeck);
      return;
    }
    set({ activeDeckId: id });

    // Load full card data when the store does not already hold it. Two cases:
    // the deck is absent entirely (direct navigation to /builder/<id>, before
    // loadDecks has run), or it came from the lightweight listing, which
    // carries only commander/partner/companion plus a count.
    //
    // The absent case used to be skipped — the guard required `deck` to exist —
    // so a bookmark, a refresh or a freshly imported deck opened with no cards
    // at all, and nothing ever re-triggered the load.
    const deck = get().decks[id];
    if (deck && !isDeckStub(deck)) return;

    try {
      const apiDeck = await deckApi.fetchDeck(id);
      const fullDeck = apiDeckToStoreDeck(apiDeck);
      set((state) => ({
        decks: { ...state.decks, [id]: fullDeck },
        deckOpenError:
          state.deckOpenError?.deckId === id ? null : state.deckOpenError,
      }));
    } catch (err) {
      logger.error("Unexpected error", "setActiveDeck.lazyLoad", err);
      const openError = deckOpenErrorFrom(id, err);
      set({ deckOpenError: openError });
      reportFailure(openFailureToast(openError));
    }
  },

  updateDeckDescription: (deckId: string, description: string) =>
    saveDeckDetail({ set, get }, {
      deckId,
      field: "description",
      value: description,
      patch: { description },
      failureToast: DECK_FAILURE_TOASTS.description,
      action: "updateDeckDescription",
    }),

  addTag: async (deckId: string, tag: string) => {
    const current = get().decks[deckId];
    if (!current) return;
    const trimmed = tag.trim().slice(0, 50);
    if (!trimmed || current.tags.includes(trimmed)) return;
    await saveDeckTags(set, get, current, [...current.tags, trimmed], "addTag");
  },

  removeTag: async (deckId: string, tag: string) => {
    const current = get().decks[deckId];
    if (!current) return;
    const tags = current.tags.filter((t) => t !== tag);
    await saveDeckTags(set, get, current, tags, "removeTag");
  },

  setCommander: async (card, printing = "player-rule") => {
    const state = get();
    const { activeDeckId } = state;
    if (!activeDeckId) return;
    if (refusedAsCommander(state, activeDeckId, card)) return;
    const commander = commanderCardOf(commandRow(card, printing), state);
    const isSeated = await seatCommander({ set, get }, activeDeckId, { commander });
    if (isSeated && printing === "player-rule")
      followRuleInSlot({ set, get }, { deckId: activeDeckId, slot: "commander", card: commander });
  },

  clearCommander: async () => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const previous = commandZoneOf(decks[activeDeckId]);
    // Also clear partner — can't have partner without commander
    const attempted: CommandZone = {
      commander: null,
      partner: null,
      pairingType: "none",
    };
    showCommandZone(set, activeDeckId, attempted);
    const settleWrite = beginWrite(set);
    try {
      await sendCommandZoneChange(set, activeDeckId, {
        slots: [
          { slot: "commander", card: null },
          { slot: "partner", card: null },
        ],
        fields: {
          commanderId: null,
          commanderName: null,
          partnerId: null,
          pairingType: "none",
        },
      });
      recordCommandZoneChange(set, {
        deckId: activeDeckId,
        from: previous,
        to: attempted,
      });
    } catch (err) {
      logger.error("Unexpected error", "clearCommander", err);
      await recoverCommanderSave({ set, get }, { activeDeckId, attempted, previous }, err);
    } finally {
      settleWrite();
    }
  },

  setPartner: async (card, printing = "player-rule") => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    if (card && refusedAsCommander(get(), activeDeckId, card)) return;
    const commander = decks[activeDeckId]?.commander ?? null;
    const previousPartner = decks[activeDeckId]?.partner ?? null;
    const previousPairingType = decks[activeDeckId]?.pairingType ?? "none";
    const deckCard: DeckCard | null = card
      ? {
          ...withListedStatus(commandRow(card, printing), get()),
          category: "commander",
        }
      : null;

    // CR 702.124: a second commander joins only through a partner ability
    // that both cards allow.
    const pairing =
      commander && deckCard ? pairCommanders(commander, deckCard) : null;
    if (commander && deckCard && !pairing) {
      useToastStore
        .getState()
        .add("warning", unpairableToast(deckCard.name, commander.name));
      return;
    }
    // Without a commander yet, the partner's own pairing opens the slot.
    const partnerPairingType = deckCard ? detectPairingType(deckCard) : "none";
    const effectivePairingType =
      pairing ??
      (previousPairingType === "none" && partnerPairingType !== "none"
        ? partnerPairingType
        : previousPairingType);

    const attempted: CommandZone = {
      commander,
      partner: deckCard,
      pairingType: effectivePairingType,
    };
    showCommandZone(set, activeDeckId, attempted);
    const settleWrite = beginWrite(set);
    try {
      await sendCommandZoneChange(set, activeDeckId, {
        slots: [{ slot: "partner", card: deckCard }],
        fields: {
          partnerId: deckCard?.id ?? null,
          pairingType: effectivePairingType,
        },
      });
      recordCommandZoneChange(set, {
        deckId: activeDeckId,
        from: {
          commander,
          partner: previousPartner,
          pairingType: previousPairingType,
        },
        to: attempted,
      });
      if (deckCard && printing === "player-rule")
        followRuleInSlot({ set, get }, { deckId: activeDeckId, slot: "partner", card: deckCard });
    } catch (err) {
      logger.error("Unexpected error", "setPartner", err);
      const restored = restorePartnerAfterFailedSave(set, get(), {
        activeDeckId,
        attemptedPartnerId: deckCard?.id ?? null,
        previousPartner,
        previousPairingType,
      });
      if (restored) {
        await settleFailedWrite(activeDeckId, err, DECK_FAILURE_TOASTS.partner);
      }
    } finally {
      settleWrite();
    }
  },

  setCompanion: async (card, printing = "player-rule") => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const deck = decks[activeDeckId];
    if (!deck) return;

    if (card === null) {
      if (!deck.companion) return;
      const settleWrite = beginWrite(set);
      try {
        await sendCommandZoneChange(set, activeDeckId, {
          slots: [{ slot: "companion", card: null }],
          fields: { companionId: null },
        });
        set((state) => ({
          decks: {
            ...state.decks,
            [activeDeckId]: withLoadedCardCount({
              ...state.decks[activeDeckId],
              companion: null,
              updatedAt: new Date(),
            }),
          },
        }));
      } catch (err) {
        logger.error("Unexpected error", "setCompanion", err);
        await settleFailedWrite(activeDeckId, err, DECK_FAILURE_TOASTS.companionRemoval);
      } finally {
        settleWrite();
      }
      return;
    }

    // CR 702.139b (MagicCompRules-20261106.txt:5024): in Commander, the
    // starting deck a companion's condition reads includes the commander, so
    // the companion waits for one.
    if (!deck.commander) {
      useToastStore
        .getState()
        .add("warning", DECK_NOTICE_TOASTS.companionNeedsCommander);
      return;
    }

    // CR 702.139a (MagicCompRules-20261106.txt:5022): only a card with the
    // companion ability can be revealed as one.
    if (!isScryfallCompanionCard(card)) {
      useToastStore.getState().add("warning", DECK_NOTICE_TOASTS.notCompanion);
      return;
    }

    // The formats that refuse it, and their sources, are in `companion.ts`.
    const refusal = companionRefusalIn(deck.format, card);
    if (refusal) {
      useToastStore.getState().add("warning", refusedCompanionToast(refusal));
      return;
    }

    const deckCard: DeckCard = {
      ...withListedStatus(commandRow(card, printing), get()),
      category: "companion",
    };

    // The companion appears once saved (B2-36 covers making it optimistic).
    const settleWrite = beginWrite(set);
    try {
      const saved = await sendCommandZoneChange(set, activeDeckId, {
        slots: [{ slot: "companion", card: deckCard }],
        fields: { companionId: deckCard.id },
      });
      const row = savedRowsBySlot(saved.cards).companion;
      set((state) => ({
        decks: {
          ...state.decks,
          [activeDeckId]: withLoadedCardCount({
            ...state.decks[activeDeckId],
            companion: {
              ...deckCard,
              id: row?.id ?? deckCard.id,
              scryfallId: row?.scryfallId ?? deckCard.id,
            },
            updatedAt: new Date(),
          }),
        },
      }));
      if (printing === "player-rule")
        followRuleInSlot({ set, get }, { deckId: activeDeckId, slot: "companion", card: deckCard });
    } catch (err) {
      logger.error("Unexpected error", "setCompanion", err);
      await settleFailedWrite(activeDeckId, err, DECK_FAILURE_TOASTS.companion);
    } finally {
      settleWrite();
    }
  },

  addCard: async (
    card: ScryfallCard,
    { quantity, zone = "main", printing = "player-rule" }: CardAddition = {}
  ): Promise<CardAdditionResult> => {
    const lists = get();
    const { activeDeckId, decks } = lists;
    if (!activeDeckId) return { kind: "no-open-deck" };
    const deck = decks[activeDeckId];
    if (!deck) return { kind: "no-open-deck" };

    const exists = rowTakingCopy(deck, card, { zone, printing });
    const plan = planCardAddition({
      requested: quantity,
      // Counted across every row and zone the limit counts.
      room: copyRoom(
        deck,
        {
          name: card.name,
          typeLine: card.type_line,
          oracleText: card.oracle_text,
        },
        zone
      ),
      format: deck.format,
      raisesBasicLand: exists !== undefined && isBasicLand(card.type_line),
    });
    if (plan.kind !== "write") return plan;
    if (exists) {
      const saved = await get().updateCardQuantity(exists.id, plan.copies, {
        isPicked: printing === "explicit",
      });
      return saved ? plan.result : { kind: "not-saved" };
    }

    // Counted from before the owned-printing lookup, which may go over the
    // network: an import starts its next card as the last one settles, and
    // the commitment index must not be read in that gap.
    pendingCardAdditionsAndRemovals += 1;
    set({ isSyncing: true });
    try {
      const deckCard = await rowToAdd(lists, card, printing);
      // The first add clamps to the copy limit, as an edit does (CR 100.2a, CR 903.5b).
      deckCard.quantity = plan.copies;
      // Apply target zone (sideboard / maybeboard / main)
      deckCard.zone = zone;
      deckCard.isMaybeboard = zone === "maybeboard";

      warnIfGameChangerAdded(deck, deckCard);

      // Optimistic update
      set((state) => ({
        decks: {
          ...state.decks,
          [activeDeckId]: updateDeckCards(
            state.decks[activeDeckId],
            (cards) => [...cards, deckCard]
          ),
        },
      }));

      try {
        const saved = await sendAddedRow(activeDeckId, addCardPayload(deckCard));
        // Update the card's local id to the DB-generated CUID for future ops
        set((state) => ({
          decks: {
            ...state.decks,
            [activeDeckId]: {
              ...state.decks[activeDeckId],
              ...updateDeckCards(state.decks[activeDeckId], (cards) =>
                cards.map((c) =>
                  c.id === deckCard.id ? { ...c, id: saved.id } : c
                )
              ),
            },
          },
          // Record in undo stack (use saved id)
          undoStack: [
            ...state.undoStack,
            {
              type: "ADD_CARD" as const,
              deckId: activeDeckId,
              card: { ...deckCard, id: saved.id },
            },
          ],
        }));
        if (printing === "player-rule")
          void followPrintingRule({ set, get }, activeDeckId, { ...deckCard, id: saved.id });
      } catch (err) {
        logger.error("Unexpected error", "addCard", err);
        if (get().decks[activeDeckId]) {
          set((state) => ({
            decks: {
              ...state.decks,
              [activeDeckId]: updateDeckCards(
                state.decks[activeDeckId],
                (cards) => withoutCard(cards, deckCard.id)
              ),
            },
          }));
          await settleFailedWrite(
            activeDeckId,
            err,
            DECK_FAILURE_TOASTS.cardAddition
          );
        }
        return { kind: "not-saved" };
      }
    } finally {
      pendingCardAdditionsAndRemovals -= 1;
      set({ isSyncing: hasPendingSaves() });
    }
    return plan.result;
  },

  addDeckCard: async (card: DeckCard, options?: DeckCardAddOptions) => {
    const lists = get();
    const { activeDeckId, decks } = lists;
    if (!activeDeckId) return "not-sent";
    const deck = decks[activeDeckId];
    if (!deck) return "not-sent";
    const room = copyRoom(deck, card, card.zone);
    if (room < 1) return "not-sent";
    const exists = uniqueDeckCards(deck).find(
      (c) => c.name === card.name && c.zone === card.zone
    );
    if (exists) {
      await stepCopies(
        { set, get },
        {
          deckId: activeDeckId,
          cardId: exists.id,
          delta: copiesWithinLimit(card.quantity, room),
          recordUndo: false,
        }
      );
      return "added";
    }
    // Counted from before the owned-printing lookup, as in `addCard`: the
    // wizard starts its next card as the last one settles.
    const settleWrite = beginWrite(set);
    try {
      const enriched = {
        ...(await builtRow(lists, card, options?.printing)),
        category: card.category,
        quantity: copiesWithinLimit(card.quantity, room),
        zone: card.zone,
        isMaybeboard: card.zone === "maybeboard",
      };

      // Optimistic update
      set((state) => ({
        decks: {
          ...state.decks,
          [activeDeckId]: updateDeckCards(
            state.decks[activeDeckId],
            (cards) => [...cards, enriched]
          ),
        },
      }));

      try {
        const saved = await sendAddedRow(activeDeckId, addCardPayload(enriched));
        set((state) => ({
          decks: {
            ...state.decks,
            [activeDeckId]: {
              ...state.decks[activeDeckId],
              ...updateDeckCards(state.decks[activeDeckId], (cards) =>
                cards.map((c) =>
                  c.id === enriched.id ? { ...c, id: saved.id } : c
                )
              ),
            },
          },
        }));
      } catch (err) {
        logger.error("Unexpected error", "addDeckCard", err);
        // The optimistic row never reached the server, so it leaves the deck.
        await takeBackRefusedCardRow({
          deckId: activeDeckId,
          cardId: enriched.id,
          error: err,
          options,
        });
        return "refused";
      }
    } finally {
      settleWrite();
    }
    return "added";
  },

  removeCard: async (cardId: string) => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;

    // Capture card before removing for undo stack
    const removedCard = decks[activeDeckId]
      ? (uniqueDeckCards(decks[activeDeckId]).find((c) => c.id === cardId) ??
        null)
      : null;
    if (!removedCard) return;
    const originalCards = uniqueDeckCards(decks[activeDeckId]);
    const removedIndex = originalCards.findIndex((card) => card.id === cardId);
    const followingCardIds = new Set(
      originalCards.slice(removedIndex + 1).map((card) => card.id)
    );
    const removalAction: DeckAction = {
      type: "REMOVE_CARD",
      deckId: activeDeckId,
      card: removedCard,
    };

    // Optimistic update
    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) =>
          cards.filter((c) => c.id !== cardId)
        ),
      },
      // Record in undo stack
      undoStack: [...state.undoStack, removalAction],
    }));

    pendingCardAdditionsAndRemovals += 1;
    set({ isSyncing: true });
    try {
      await sendRemovedRow(activeDeckId, removedCard);
    } catch (err) {
      logger.error("Unexpected error", "removeCard", err);
      set((state) => {
        const currentDeck = state.decks[activeDeckId];
        return {
          decks: currentDeck
            ? {
                ...state.decks,
                [activeDeckId]: updateDeckCards(currentDeck, (cards) => {
                  if (cards.some((card) => card.id === cardId)) return cards;
                  const followingIndex = cards.findIndex((card) =>
                    followingCardIds.has(card.id)
                  );
                  const restoreIndex =
                    followingIndex < 0 ? cards.length : followingIndex;
                  return [
                    ...cards.slice(0, restoreIndex),
                    removedCard,
                    ...cards.slice(restoreIndex),
                  ];
                }),
              }
            : state.decks,
          undoStack: state.undoStack.filter(
            (action) => action !== removalAction
          ),
        };
      });
      await settleFailedWrite(activeDeckId, err, DECK_FAILURE_TOASTS.cardRemoval);
    } finally {
      pendingCardAdditionsAndRemovals -= 1;
      set({ isSyncing: hasPendingSaves() });
    }
  },

  updateCardCategory: async (cardId, category) => {
    await setCategoryTogether({ set, get }, [cardId], category);
  },

  updateCardQuantity: async (cardId, delta, options) => {
    const { activeDeckId: deckId } = get();
    if (!deckId) return false;
    return stepCopies(
      { set, get },
      { deckId, cardId, delta, recordUndo: true, ...options }
    );
  },

  promoteToCommander: async (cardId) => {
    const state = get();
    const { activeDeckId } = state;
    if (!activeDeckId) return;
    const card = state.decks[activeDeckId]?.cards.find((c) => c.id === cardId);
    if (!card || refusedAsCommander(state, activeDeckId, card)) return;
    // The card leaves the deck list and takes the commander slot in one request.
    await seatCommander({ set, get }, activeDeckId, {
      commander: commanderCardOf(card, state),
      promoted: card,
    });
  },

  swapCardPrinting: async (cardId, printing) => {
    const { activeDeckId } = get();
    if (!activeDeckId) return;
    const previousCard = get().decks[activeDeckId]?.cards.find(
      (card) => card.id === cardId
    );
    if (!previousCard) return;
    await changePrinting(
      { set, get },
      {
        deckId: activeDeckId,
        previousCard,
        columns: printingColumns(printing, "explicit"),
        failureToast: DECK_FAILURE_TOASTS.cardPrinting,
      }
    );
  },

  updateCardNotes: async (cardId: string, notes: string | null) => {
    const { activeDeckId } = get();
    if (!activeDeckId) return;
    const deck = get().decks[activeDeckId];
    const currentCard =
      deck && uniqueDeckCards(deck).find((card) => card.id === cardId);
    if (!currentCard) return;
    const key = `${activeDeckId}:${cardId}`;
    const pending = pendingNotesWrites.get(key) ?? {
      confirmedNotes: currentCard.notes,
      tail: Promise.resolve(),
    };
    pendingNotesWrites.set(key, pending);

    // Optimistic update
    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) =>
          cards.map((c) => (c.id === cardId ? { ...c, notes } : c))
        ),
      },
    }));

    set({ isSyncing: true });
    const write = pending.tail.then(async () => {
      try {
        await sendChangedRow(
          activeDeckId,
          { cardId, columns: { notes } },
          (target) => deckApi.updateCardNotes(target, cardId, notes)
        );
        pending.confirmedNotes = notes;
      } catch (err) {
        logger.error("Unexpected error", "updateCardNotes", err);
        if (pending.tail === write) {
          set((state) => {
            const currentDeck = state.decks[activeDeckId];
            if (!currentDeck) return state;
            return {
              decks: {
                ...state.decks,
                [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
                  restoreCardNotes(cards, cardId, notes, pending.confirmedNotes)
                ),
              },
            };
          });
          await settleFailedWrite(activeDeckId, err, DECK_FAILURE_TOASTS.cardNotes);
        }
      } finally {
        if (pending.tail === write) {
          pendingNotesWrites.delete(key);
          set({ isSyncing: hasPendingSaves() });
        }
      }
    });
    pending.tail = write;
    await write;
  },

  moveCardToZone: async (cardId, zone, options) => {
    const {
      deckId: activeDeckId = get().activeDeckId,
      recordUndo = true,
      settleFailure = settleFailedWrite,
    } = options ?? {};
    if (!activeDeckId) return;

    const deck = get().decks[activeDeckId];
    if (!deck) return;
    const stored = deck.cards.find((card) => card.id === cardId);
    const mirror = stored
      ? undefined
      : deck.maybeboard.find((card) => card.id === cardId);
    const moved = stored ?? mirror;
    if (!moved) return;
    const currentZone = stored?.zone ?? "maybeboard";
    const persistedZone = stored?.zone ?? mirror?.zone ?? "main";
    if (currentZone === zone && persistedZone === zone) return;
    if (
      moveExceedsCopyLimit(deck, { card: moved, from: currentZone, to: zone })
    )
      return;

    const key = `${activeDeckId}:${cardId}`;
    const pending = pendingZoneWrites.get(key) ?? {
      confirmedZone: persistedZone,
      tail: Promise.resolve(),
    };
    pendingZoneWrites.set(key, pending);

    // Optimistic update
    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: setCardsZone(
          state.decks[activeDeckId],
          new Set([cardId]),
          zone
        ),
      },
    }));

    set({ isSyncing: true });
    const write = pending.tail.then(async () => {
      try {
        await sendChangedRow(
          activeDeckId,
          { cardId, columns: { zone } },
          (target) => deckApi.updateCardZone(target, cardId, zone)
        );
        pending.confirmedZone = zone;
        if (recordUndo && persistedZone !== zone) {
          set((state) => ({
            undoStack: [
              ...state.undoStack,
              {
                type: "MOVE_ZONE",
                deckId: activeDeckId,
                cardId,
                from: persistedZone,
                to: zone,
              },
            ],
          }));
        }
      } catch (err) {
        logger.error("Unexpected error", "moveCardToZone", err);
        const deckAtFailure = get().decks[activeDeckId];
        if (
          pending.tail === write &&
          deckAtFailure &&
          uniqueDeckCards(deckAtFailure).some((card) => card.id === cardId)
        ) {
          set((state) => {
            const currentDeck = state.decks[activeDeckId];
            const latestCard = currentDeck
              ? uniqueDeckCards(currentDeck).find((card) => card.id === cardId)
              : undefined;
            if (latestCard?.zone !== zone) return state;
            return {
              decks: {
                ...state.decks,
                [activeDeckId]: setCardsZone(
                  currentDeck,
                  new Set([cardId]),
                  pending.confirmedZone
                ),
              },
            };
          });
          await settleFailure(activeDeckId, err, DECK_FAILURE_TOASTS.cardMove);
        }
      } finally {
        if (pending.tail === write) {
          pendingZoneWrites.delete(key);
          set({ isSyncing: hasPendingSaves() });
        }
      }
    });
    pending.tail = write;
    await write;
  },

  bulkMoveToZone: (cardIds, zone) =>
    moveCardsTogether({ set, get }, cardIds, zone),

  bulkSetCategory: (cardIds, category) =>
    setCategoryTogether({ set, get }, cardIds, category),

  bulkRemoveCards: async (cardIds) => {
    const { activeDeckId } = get();
    if (!activeDeckId || cardIds.length === 0) return;

    const previousDeck = get().decks[activeDeckId];
    if (!previousDeck) return;
    const originalCards = uniqueDeckCards(previousDeck);

    const selectedIds = new Set(cardIds);
    const removedCards = originalCards.filter((card) =>
      selectedIds.has(card.id)
    );
    const idSet = new Set(removedCards.map((card) => card.id));
    if (idSet.size === 0) return;
    const failures = groupFailures(activeDeckId);
    const refusedIds = new Set<string>();
    const batch = removalOf(activeDeckId, removedCards);
    // Optimistic update
    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) =>
          cards.filter((c) => !idSet.has(c.id))
        ),
      },
      undoStack: [...state.undoStack, batch],
    }));

    set({ isSyncing: true });
    pendingBulkRemovals += 1;
    try {
      await Promise.all(
        removedCards.map(async (removedCard) => {
          try {
            await sendRemovedRow(activeDeckId, removedCard);
          } catch (err) {
            logger.error("Unexpected error", "bulkRemoveCards", err);
            const followingCardIds = new Set(
              originalCards
                .slice(originalCards.indexOf(removedCard) + 1)
                .map((card) => card.id)
            );
            set((state) => {
              const currentDeck = state.decks[activeDeckId];
              if (!currentDeck) return state;
              return {
                decks: {
                  ...state.decks,
                  [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
                    restoreRemovedCard(cards, removedCard, followingCardIds)
                  ),
                },
              };
            });
            refusedIds.add(removedCard.id);
            await failures.settleFailure(
              activeDeckId,
              err,
              DECK_FAILURE_TOASTS.cardRemoval
            );
          }
        })
      );
    } catch (err) {
      logger.error("Unexpected error", "bulkRemoveCards", err);
    } finally {
      set((state) => ({
        undoStack: withoutRefusedChanges(state.undoStack, batch, refusedIds),
      }));
      await failures.report();
      pendingBulkRemovals -= 1;
      set({ isSyncing: hasPendingSaves() });
    }
  },

  setTargetBracket: (bracket) =>
    saveActiveDeckDetail({ set, get }, {
      field: "targetBracket",
      value: bracket,
      patch: { targetBracket: bracket },
      failureToast: DECK_FAILURE_TOASTS.targetBracket,
      action: "setTargetBracket",
    }),

  setManualBracket: (bracket) =>
    saveActiveDeckDetail({ set, get }, {
      field: "manualBracket",
      value: bracket,
      patch: { manualBracket: bracket },
      failureToast: DECK_FAILURE_TOASTS.manualBracket,
      action: "setManualBracket",
    }),

  setBudget: (budget) =>
    saveActiveDeckDetail({ set, get }, {
      field: "budget",
      value: budget,
      patch: { budget },
      failureToast: DECK_FAILURE_TOASTS.budget,
      action: "setBudget",
    }),

  setTheme: (theme) =>
    saveActiveDeckDetail({ set, get }, {
      field: "theme",
      value: theme,
      patch: { theme },
      failureToast: DECK_FAILURE_TOASTS.theme,
      action: "setTheme",
    }),

  setFormat: async (format) => {
    const { activeDeckId } = get();
    const deck = activeDeckId ? get().decks[activeDeckId] : undefined;
    if (!activeDeckId || !deck) return false;

    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: { ...deck, format, updatedAt: new Date() },
      },
    }));
    return saveFormat(
      { set, get },
      { deckId: activeDeckId, attempted: format, previous: deck.format }
    );
  },

  addToMaybeboard: async (card: ScryfallCard) => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const deck = decks[activeDeckId];
    if (!deck) return;

    // As in the deck (CR 903.5b), a basic land may sit in the maybeboard more than once.
    const exists =
      !isBasicLand(card.type_line ?? "") &&
      uniqueDeckCards(deck).find(
        (c) => c.name === card.name && c.zone === "maybeboard"
      );
    if (exists) return;

    const deckCard = withListedStatus(makeDeckCard(card), get());
    deckCard.zone = "maybeboard";
    deckCard.isMaybeboard = true;

    // Optimistic update
    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) => [
          ...cards,
          deckCard,
        ]),
      },
    }));

    try {
      const saved = await sendAddedRow(activeDeckId, addCardPayload(deckCard));
      // Update id to DB-generated id
      set((state) => ({
        decks: {
          ...state.decks,
          [activeDeckId]: {
            ...updateDeckCards(state.decks[activeDeckId], (cards) =>
              cards.map((c) => (c.id === card.id ? { ...c, id: saved.id } : c))
            ),
          },
        },
      }));
      void followPrintingRule({ set, get }, activeDeckId, { ...deckCard, id: saved.id });
    } catch (err) {
      logger.error("Unexpected error", "addToMaybeboard", err);
      set((state) => {
        const currentDeck = state.decks[activeDeckId];
        if (!currentDeck) return state;
        return {
          decks: {
            ...state.decks,
            [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
              cards.filter(
                (current) =>
                  current.id !== deckCard.id || current.zone !== "maybeboard"
              )
            ),
          },
        };
      });
      await settleFailedWrite(
        activeDeckId,
        err,
        get().decks[activeDeckId] ? DECK_FAILURE_TOASTS.cardAddition : undefined
      );
    }
  },

  removeFromMaybeboard: async (cardId: string) => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const deck = decks[activeDeckId];
    if (!deck) return;
    const heldCards = uniqueDeckCards(deck);
    const removedIndex = heldCards.findIndex((card) => card.id === cardId);
    const removedCard =
      removedIndex < 0 ? null : (heldCards[removedIndex] ?? null);
    const followingCardIds = new Set(
      heldCards.slice(removedIndex + 1).map((card) => card.id)
    );

    set((state) => ({
      decks: {
        ...state.decks,
        [activeDeckId]: updateDeckCards(state.decks[activeDeckId], (cards) =>
          cards.filter((c) => c.id !== cardId)
        ),
      },
    }));

    try {
      await sendRemovedRow(activeDeckId, {
        id: cardId,
        name: removedCard?.name ?? "",
      });
    } catch (err) {
      logger.error("Unexpected error", "removeFromMaybeboard", err);
      const restoredCard = get().decks[activeDeckId] ? removedCard : null;
      if (restoredCard) {
        set((state) => {
          const currentDeck = state.decks[activeDeckId];
          if (!currentDeck) return state;
          return {
            decks: {
              ...state.decks,
              [activeDeckId]: updateDeckCards(currentDeck, (cards) =>
                restoreRemovedCard(cards, restoredCard, followingCardIds)
              ),
            },
          };
        });
      }
      // Settled even when no card came back: a write refused as stale still reloads the deck.
      await settleFailedWrite(
        activeDeckId,
        err,
        restoredCard ? DECK_FAILURE_TOASTS.cardRemoval : undefined
      );
    }
  },

  moveToMaybeboard: async (cardId: string) => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const deck = decks[activeDeckId];
    if (!deck) return;

    const card = uniqueDeckCards(deck).find((c) => c.id === cardId);
    if (!card || card.zone === "maybeboard") return;

    await get().moveCardToZone(cardId, "maybeboard");
  },

  moveToDeck: async (cardId: string) => {
    const { activeDeckId, decks } = get();
    if (!activeDeckId) return;
    const deck = decks[activeDeckId];
    if (!deck) return;

    const cards = uniqueDeckCards(deck);
    const card = cards.find(
      (candidate) => candidate.id === cardId && candidate.zone === "maybeboard"
    );
    if (!card) return;

    const alreadyInDeck = cards.some(
      (candidate) =>
        candidate.name === card.name && candidate.zone !== "maybeboard"
    );
    if (alreadyInDeck) return;

    await get().moveCardToZone(cardId, "main");
  },

  getActiveDeck: () => {
    const { activeDeckId, decks } = get();
    return activeDeckId ? (decks[activeDeckId] ?? null) : null;
  },
}));

/**
 * Runs `work` as one deck write in flight: `isSyncing` stays up from its
 * start until it settles, the network lookups between its writes included.
 *
 * Why: the commitment index reads again once the deck's writes have all
 * settled. A sequence of writes with lookups between them, such as the AI
 * wizard's save, would otherwise let a read through in each lookup's gap.
 *
 * @param work - The writes and lookups to run; its rejection passes through
 * @returns What `work` resolves to
 */
export async function asOneDeckWrite<T>(work: () => Promise<T>): Promise<T> {
  const settleWrite = beginWrite(useDeckStore.setState);
  try {
    return await work();
  } finally {
    settleWrite();
  }
}

if (typeof window !== "undefined") {
  // Set beside the initial state, never in it: hydration renders the initial
  // state, as the server did, and the stored layout applies right after.
  const searchViewMode = storedSearchViewMode();
  if (searchViewMode) useDeckStore.setState({ searchViewMode });

  useDeckStore.subscribe((state) => {
    const guestDeck = state.decks[GUEST_DECK_ID];
    if (guestDeck) saveGuestDeck(guestDeck);
    openDeckMemory.remember(state.activeDeckId);
  });
}
