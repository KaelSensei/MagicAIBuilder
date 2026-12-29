/**
 * HTTP client for the deck API routes, as the deck store calls them.
 *
 * Row writes take part in the deck's optimistic lock (#1400): each names the
 * deck and the version the browser read ({@link DeckWriteTarget}, as the
 * server's repository port does) and answers the deck's new version
 * ({@link VersionedAnswer}). A guest deck answers locally, writes nothing and
 * carries no version.
 *
 * @module db/deck-api
 */
import {
  DeckApiError,
  readAnsweredVersion,
  type VersionedAnswer,
} from "@/lib/db/deck-api-answer";
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type { CopiedPrintingsChoice } from "@/lib/deck/copied-printings";
import type { DeckWriteTarget } from "@/lib/deck/deck-repository-port";
import type { PrintingSource } from "@/lib/printing/printing-source";
import type {
  Deck,
  DeckCard,
  DeckZone,
  CardCategory,
  CommanderPairingType,
  ListedBuilds,
} from "@/lib/deck/types";
import {
  rowFillsCommandSlot,
  type CommandSlot,
  type CommandZonePatch,
} from "@/lib/deck/bulk-edit-command-zone";
import {
  createGuestDeck,
  isGuestDeckId,
  loadGuestDeck,
} from "@/lib/deck/guest-deck";

/** Shape returned by the API (dates as ISO strings) */
export interface ApiDeck extends Omit<
  Deck,
  | "createdAt"
  | "updatedAt"
  | "commander"
  | "partner"
  | "cards"
  | "targetBracket"
  | "manualBracket"
  | "cardRowCount"
> {
  createdAt: string;
  updatedAt: string;
  commanderId: string | null;
  commanderName: string | null;
  partnerId: string | null;
  companionId: string | null;
  pairingType: CommanderPairingType;
  /** Raw DB value — read as an official bracket (1–5) in the store */
  targetBracket: number;
  /** Raw DB value — read as an official bracket (1–5) or null in the store */
  manualBracket: number | null;
  isAIGenerated: boolean;
  isPublic: boolean;
  forkedFromDeckId?: string | null;
  forkedFromDeckName?: string | null;
  forkedFromUserName?: string | null;
  cards: ApiDeckCard[];
  /** Prisma _count — present on listing responses: card rows, not copies */
  _count?: { cards: number };
  /** Present on listing responses, for a deck with a build besides its main one. */
  builds?: ListedBuilds;
}

export interface ApiDeckCard extends Omit<DeckCard, "id" | "zone"> {
  id: string; // DB-generated CUID (not scryfall id)
  deckId: string;
  scryfallId: string;
  isCommander: boolean;
  isPartner: boolean;
  zone: DeckZone;
}

/** Paginated deck listing response */
export interface ApiDeckListResponse {
  decks: ApiDeck[];
  total: number;
  page: number;
  limit: number;
}

function guestCardToApiCard(
  card: DeckCard,
  isCommander = false,
  isPartner = false
): ApiDeckCard {
  return {
    ...card,
    deckId: "guest",
    scryfallId: card.scryfallId ?? card.id,
    isCommander,
    isPartner,
  };
}

function getGuestApiDeck(): ApiDeck {
  const deck = loadGuestDeck() ?? createGuestDeck();
  const cards = deck.cards.map((card) => guestCardToApiCard(card));
  if (deck.commander) cards.push(guestCardToApiCard(deck.commander, true));
  if (deck.partner) cards.push(guestCardToApiCard(deck.partner, true, true));
  if (deck.companion) cards.push(guestCardToApiCard(deck.companion));
  return {
    ...deck,
    createdAt: deck.createdAt.toISOString(),
    updatedAt: deck.updatedAt.toISOString(),
    commanderId: deck.commander?.scryfallId ?? deck.commander?.id ?? null,
    commanderName: deck.commander?.name ?? null,
    partnerId: deck.partner?.scryfallId ?? deck.partner?.id ?? null,
    companionId: deck.companion?.scryfallId ?? deck.companion?.id ?? null,
    cards,
  };
}

function getGuestApiCard(cardId: string): ApiDeckCard {
  const deck = loadGuestDeck() ?? createGuestDeck();
  const card = [
    ...deck.cards,
    ...deck.maybeboard,
    deck.commander,
    deck.partner,
    deck.companion,
  ].find((candidate) => candidate?.id === cardId);
  return guestCardToApiCard(
    card ?? {
      id: cardId,
      name: "",
      manaCost: "",
      cmc: 0,
      typeLine: "",
      oracleText: "",
      colorIdentity: [],
      isGameChanger: false,
      isBanned: false,
      price: null,
      priceEur: null,
      imageUri: "",
      artCropUri: "",
      category: "other",
      quantity: 1,
      zone: "main",
    }
  );
}

export type { VersionedAnswer } from "@/lib/db/deck-api-answer";
export type { DeckWriteTarget } from "@/lib/deck/deck-repository-port";

/** Longest server-supplied message we will forward to the UI. */
const MAX_API_ERROR_LENGTH = 200;

/**
 * Throws a {@link DeckApiError} with the server's own `error` string when it
 * sent one.
 *
 * A bare "HTTP 500" told the user nothing and told us nothing either; the deck
 * routes already return a short, fixed reason, so surface it. Only the `error`
 * field is read — never the whole body — so nothing unexpected reaches the UI.
 */
async function handleApiError(res: Response, context: string): Promise<never> {
  let detail = "";
  try {
    const body: unknown = await res.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      detail = body.error.slice(0, MAX_API_ERROR_LENGTH);
    }
  } catch {
    // Non-JSON error body (a proxy timeout page, say) — the status is all we have.
  }
  throw new DeckApiError(context, res.status, detail);
}

/**
 * How long one versioned deck write may run, in milliseconds, before it is
 * aborted and rejects with a `TimeoutError`, which the store treats as any
 * other network failure. The same budget as the deck reads above: a loaded
 * host answers a card write in well under a second, and the writes of one
 * deck go one after the other (`deck-write-queue.ts`), so a write that never
 * answers must not hold the deck's later writes for longer than a read would.
 */
export const DECK_WRITE_TIMEOUT_MS = 15_000;

/**
 * The query string of a card DELETE: `?expectedVersion=<n>`, or nothing
 * (RFC 9110 §9.3.5: no body on DELETE). The server refuses the write with 409
 * when the deck has moved on; without a version the write is not checked.
 */
function deleteQuery({ expectedVersion }: DeckWriteTarget): string {
  return expectedVersion === undefined ? "" : `?expectedVersion=${expectedVersion}`;
}

// ─── Deck CRUD ────────────────────────────────────────────────────────────────

export async function fetchDecks(
  page = 0,
  limit = 20
): Promise<ApiDeckListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  return withRequestDeadline<ApiDeckListResponse>(async (signal) => {
    const res = await fetch(`/api/decks?${params}`, { signal });
    if (!res.ok) await handleApiError(res, "fetchDecks");
    return await res.json();
  });
}

export async function fetchDeck(id: string): Promise<ApiDeck> {
  if (isGuestDeckId(id)) return getGuestApiDeck();
  return withRequestDeadline<ApiDeck>(async (signal) => {
    const res = await fetch(`/api/decks/${id}`, { signal });
    if (!res.ok) await handleApiError(res, "fetchDeck");
    return await res.json();
  });
}

/**
 * JSON request headers, with `Idempotency-Key` when a key is given: `POST /api/decks` then keeps
 * the key with the deck and answers that deck to any later request carrying it.
 */
function createHeaders(idempotencyKey?: string): Record<string, string> {
  return idempotencyKey === undefined
    ? { "Content-Type": "application/json" }
    : { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey };
}

/**
 * Creates an empty deck.
 *
 * With an `idempotencyKey`, repeating the request with the same key returns the
 * deck the first request wrote instead of writing a second one, so a retry
 * after a lost response is safe.
 *
 * @param name - the deck's name
 * @param opts - the deck's fields, and `idempotencyKey`: the same value for
 *   every attempt at the same deck (8–128 of `A-Za-z0-9_.:-`)
 * @returns the created deck, or the one an earlier attempt with the key created
 * @throws When the server refuses or fails the create
 */
export async function createDeck(
  name: string,
  opts?: {
    format?: string;
    targetBracket?: number;
    budget?: number | null;
    commanderId?: string | null;
    commanderName?: string | null;
    partnerId?: string | null;
    isAIGenerated?: boolean;
    idempotencyKey?: string;
  }
): Promise<ApiDeck> {
  const { idempotencyKey, ...fields } = opts ?? {};
  const res = await fetch("/api/decks", {
    method: "POST",
    headers: createHeaders(idempotencyKey),
    body: JSON.stringify({ name, ...fields }),
  });
  if (!res.ok) await handleApiError(res, "createDeck");
  return res.json();
}

/** A whole deck, command zone and cards included, for `POST /api/decks`. */
export interface CreateDeckWithCardsBody {
  readonly name: string;
  readonly format: string;
  readonly targetBracket: number;
  readonly manualBracket: number | null;
  readonly budget: number | null;
  readonly description: string;
  readonly tags: readonly string[];
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  readonly pairingType: CommanderPairingType;
  readonly cards: readonly AddCardPayload[];
  /** The theme as this browser holds it; one the server cannot read is left out of the deck. */
  readonly theme?: unknown;
}

/**
 * Creates a deck with all of its cards in one request.
 *
 * The server keeps the key with the deck: repeating the request with the same
 * key returns that deck instead of writing a second one, so a double click or a
 * retry after a lost response is safe.
 *
 * @param body - the deck and its cards
 * @param idempotencyKey - the same value for every attempt at the same deck
 * @returns the created deck, or the one an earlier attempt created
 */
export async function createDeckWithCards(
  body: CreateDeckWithCardsBody,
  idempotencyKey: string
): Promise<ApiDeck> {
  const res = await fetch("/api/decks", {
    method: "POST",
    headers: createHeaders(idempotencyKey),
    body: JSON.stringify(body),
  });
  if (!res.ok) await handleApiError(res, "createDeckWithCards");
  return res.json();
}

/**
 * The deck fields `PATCH /api/decks/[id]` writes: metadata only. The command
 * zone is not among them; `changeCommandZone` is its one write path.
 */
export type DeckMetadataPatch = Partial<{
  name: string;
  format: string;
  targetBracket: number;
  manualBracket: number | null;
  budget: number | null;
  description: string;
  tags: string[];
  isAIGenerated?: boolean;
  isPublic?: boolean;
  seekingFeedback?: boolean;
  feedbackQuestion?: string | null;
}>;

/**
 * Writes a deck's metadata through `PATCH /api/decks/[id]`.
 *
 * @param id - The deck; a guest deck answers locally and writes nothing.
 * @param patch - The fields to write; an absent key keeps the stored value.
 * @returns The deck as stored after the write.
 * @throws Error when the server refuses or fails the write (`handleApiError`).
 */
export async function updateDeck(
  id: string,
  patch: DeckMetadataPatch
): Promise<ApiDeck> {
  if (isGuestDeckId(id)) return getGuestApiDeck();
  const res = await fetch(`/api/decks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) await handleApiError(res, "updateDeck");
  return res.json();
}

/**
 * Stores a deck's theme, or removes it with `null`, through
 * `PUT /api/decks/[id]/theme` (I-102 slice 2).
 *
 * @param target - the deck, and the version this browser read when it can
 *   vouch for one; a guest deck answers locally and writes nothing
 * @param theme - a `DeckTheme`, which the server reads again
 * @returns the deck's new version
 * @throws DeckApiError when the server refuses (409 for a stale version) or fails the write
 */
export async function updateDeckTheme(
  { deckId, expectedVersion }: DeckWriteTarget,
  theme: unknown
): Promise<VersionedAnswer> {
  if (isGuestDeckId(deckId)) return {};
  const res = await fetch(`/api/decks/${deckId}/theme`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ theme, expectedVersion }),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) await handleApiError(res, "updateDeckTheme");
  return readAnsweredVersion(res);
}

export async function deleteDeck(id: string): Promise<void> {
  if (isGuestDeckId(id)) return;
  const res = await fetch(`/api/decks/${id}`, { method: "DELETE" });
  if (!res.ok) await handleApiError(res, "deleteDeck");
}

/**
 * Asks the server for a private copy of a deck.
 *
 * @param id - the deck to copy
 * @param name - the copy's name, in the player's language; left out, the
 *   server names it `<name> (Copy)`
 * @returns the copy, as the server wrote it
 * @throws DeckApiError when the server refuses or fails the copy
 */
export async function duplicateDeck(
  id: string,
  name?: string
): Promise<ApiDeck> {
  const res = await fetch(`/api/decks/${id}/duplicate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // JSON drops an undefined name, so a copy without one sends `{}`.
    body: JSON.stringify({ name }),
  });
  if (!res.ok) await handleApiError(res, "duplicateDeck");
  return res.json();
}

/**
 * Copies a public deck into the player's own decks.
 *
 * @param id - the deck to copy
 * @param printings - its own printings, or those of the player's saved rule
 * @param build - the address of the shown build to copy; left out for the main build (I-55 9.5)
 * @returns the copy; under a rule `copiedPrintingsOf` reads how its printings were chosen
 * @throws DeckApiError when the server refuses, 424 when Scryfall did not give the printings,
 *   409 when the build is not shown
 */
export async function forkPublicDeck(
  id: string,
  printings: CopiedPrintingsChoice = "source",
  build?: string
): Promise<ApiDeck> {
  const res = await fetch(`/api/decks/${id}/fork`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ printings, build }),
  });
  if (!res.ok) await handleApiError(res, "forkPublicDeck");
  return res.json();
}

// ─── Card CRUD ────────────────────────────────────────────────────────────────

export interface AddCardPayload {
  scryfallId: string;
  name: string;
  manaCost?: string;
  cmc?: number;
  typeLine?: string;
  oracleText?: string;
  power?: string | null;
  toughness?: string | null;
  colorIdentity?: string[];
  isGameChanger?: boolean;
  isBanned?: boolean;
  price?: number | null;
  /** Scryfall's euros for the same printing (I-96); absent is stored as none. */
  priceEur?: number | null;
  imageUri?: string;
  artCropUri?: string;
  category?: string;
  quantity?: number;
  isCommander?: boolean;
  isPartner?: boolean;
  zone?: "main" | "sideboard" | "maybeboard"; // Target zone (defaults to "main")
  /** Why the row holds its printing; absent is stored as `legacy`. */
  printingSource?: PrintingSource;
  /** The private note of a removed card that comes back; a card added anew has none. */
  notes?: string | null;
}

/**
 * The row the guest deck keeps for a card the server would have inserted.
 *
 * @param deckId - the guest deck id
 * @param id - the row id to give it
 * @param payload - the card as sent to the add-card route
 * @returns the row, with the defaults the database would apply
 */
function guestRowFromPayload(deckId: string, id: string, payload: AddCardPayload): ApiDeckCard {
  return {
    id,
    deckId,
    scryfallId: payload.scryfallId,
    name: payload.name,
    manaCost: payload.manaCost ?? "",
    cmc: payload.cmc ?? 0,
    typeLine: payload.typeLine ?? "",
    oracleText: payload.oracleText ?? "",
    power: payload.power,
    toughness: payload.toughness,
    colorIdentity: payload.colorIdentity ?? [],
    isGameChanger: payload.isGameChanger ?? false,
    isBanned: payload.isBanned ?? false,
    price: payload.price ?? null,
    priceEur: payload.priceEur,
    imageUri: payload.imageUri ?? "",
    artCropUri: payload.artCropUri ?? "",
    category: normalizeCardCategory(payload.category),
    quantity: payload.quantity ?? 1,
    notes: null,
    isCommander: payload.isCommander ?? false,
    isPartner: payload.isPartner ?? false,
    zone: payload.zone ?? "main",
    printingSource: payload.printingSource,
  };
}

/** The deck an added card goes to, and where the card comes from. */
export interface AddCardTarget extends DeckWriteTarget {
  /** The completion page chose the card, so the server checks it as a proposal (422). */
  readonly fromCompletion?: boolean;
}

/**
 * Adds a row through `POST /api/decks/[id]/cards`.
 *
 * @param target - the deck, and the version this browser read when it can
 *   vouch for one; a guest deck answers locally and writes nothing
 * @param payload - the card as a row
 * @returns the saved row and the deck's new version
 * @throws DeckApiError when the server refuses (409 for a stale version, 422 for a completion's card
 *   that no longer fits) or fails the write
 */
export async function addCard(
  { deckId, expectedVersion, fromCompletion }: AddCardTarget,
  payload: AddCardPayload
): Promise<ApiDeckCard & VersionedAnswer> {
  if (isGuestDeckId(deckId)) return guestRowFromPayload(deckId, payload.scryfallId, payload);
  const res = await fetch(`/api/decks/${deckId}/cards`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, expectedVersion, fromCompletion }),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) await handleApiError(res, "addCard");
  return res.json();
}

/**
 * Removes a row through `DELETE /api/decks/[id]/cards/[cardId]`.
 *
 * @param target - the deck, and the version this browser read, sent as
 *   `?expectedVersion=`; a guest deck answers locally and writes nothing
 * @param cardId - the row
 * @returns the deck's new version
 * @throws DeckApiError when the server refuses (409 for a stale version) or fails the write
 */
export async function removeCard(
  target: DeckWriteTarget,
  cardId: string
): Promise<VersionedAnswer> {
  if (isGuestDeckId(target.deckId)) return {};
  const res = await fetch(
    `/api/decks/${target.deckId}/cards/${cardId}${deleteQuery(target)}`,
    { method: "DELETE", signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS) }
  );
  if (!res.ok) await handleApiError(res, "removeCard");
  // The row is gone whatever the body says; only its version is read.
  return readAnsweredVersion(res);
}

/**
 * Writes some columns of one row through `PATCH /api/decks/[id]/cards/[cardId]`,
 * with the deck version this browser read beside them. A failure names the
 * columns it carried, for the log: `[patchCard:notes] HTTP 500`.
 *
 * @returns the row as saved, and the deck's new version
 * @throws DeckApiError when the server refuses (409 for a stale version) or fails the write
 */
async function patchCard(
  { deckId, expectedVersion }: DeckWriteTarget,
  cardId: string,
  columns: Record<string, unknown>
): Promise<ApiDeckCard & VersionedAnswer> {
  if (isGuestDeckId(deckId)) return getGuestApiCard(cardId);
  const res = await fetch(`/api/decks/${deckId}/cards/${cardId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...columns, expectedVersion }),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) {
    await handleApiError(res, `patchCard:${Object.keys(columns).join(",")}`);
  }
  return res.json();
}

/** Writes a row's category. See {@link patchCard}. */
export function updateCardCategory(
  target: DeckWriteTarget,
  cardId: string,
  category: CardCategory
): Promise<ApiDeckCard & VersionedAnswer> {
  return patchCard(target, cardId, { category });
}

/** Writes a row's notes; `null` clears them. See {@link patchCard}. */
export function updateCardNotes(
  target: DeckWriteTarget,
  cardId: string,
  notes: string | null
): Promise<ApiDeckCard & VersionedAnswer> {
  return patchCard(target, cardId, { notes });
}

/** Moves a row to a zone. See {@link patchCard}. */
export function updateCardZone(
  target: DeckWriteTarget,
  cardId: string,
  zone: "main" | "sideboard" | "maybeboard"
): Promise<ApiDeckCard & VersionedAnswer> {
  return patchCard(target, cardId, { zone });
}

/** Writes a row's quantity. See {@link patchCard}. */
export function updateCardQuantity(
  target: DeckWriteTarget,
  cardId: string,
  quantity: number
): Promise<ApiDeckCard & VersionedAnswer> {
  return patchCard(target, cardId, { quantity });
}

/**
 * The printing fields a printing swap writes on one row. `price` is the new
 * printing's USD price, `null` when Scryfall has none; an absent `price`
 * keeps the stored one.
 */
export interface CardPrinting {
  readonly scryfallId: string;
  readonly imageUri?: string;
  readonly artCropUri?: string;
  readonly price?: number | null;
  /** The new printing's EUR price, `null` when Scryfall has none; absent is stored as none (I-96). */
  readonly priceEur?: number | null;
  /** Why the row takes this printing; absent is stored as `legacy`. */
  readonly printingSource?: PrintingSource;
}

/** Swaps a row's printing. See {@link patchCard}. */
export function updateCardPrinting(
  target: DeckWriteTarget,
  cardId: string,
  printing: CardPrinting
): Promise<ApiDeckCard & VersionedAnswer> {
  return patchCard(target, cardId, { ...printing });
}

/** One row's new printing, with every column its printing decides. */
export interface CardPrintingWrite extends Required<CardPrinting> {
  readonly cardId: string;
}

/** Row changes the server applies to a deck in one transaction. */
export interface DeckCardChanges {
  readonly removeCardIds: readonly string[];
  readonly quantityChanges: readonly { readonly cardId: string; readonly quantity: number }[];
  /** Rows that change printing in place, a command-zone row included; absent for none. */
  readonly printingChanges?: readonly CardPrintingWrite[];
  readonly addCards: readonly AddCardPayload[];
  /** Command-zone slots whose rows are removed, whichever rows hold them. */
  readonly clearCommandSlots?: readonly CommandSlot[];
  /** The deck's command-zone fields, sent only when the edit changes them. */
  readonly commandZone?: CommandZonePatch;
  /** The deck version the client last read; absent means "do not check". */
  readonly expectedVersion?: number;
  /** The completion page chose the added cards, so the server checks them as proposals (422). */
  readonly fromCompletion?: boolean;
}

/**
 * Applies a change set to the guest deck the way the server applies it to rows.
 *
 * New rows get ids from their printing, role and zone: the guest deck has no
 * database to hand them out, and one printing can sit in two zones.
 *
 * @param deckId - the guest deck id
 * @param changes - rows to remove, resize, reprint and add
 * @returns the guest deck with the changes applied
 */
function applyGuestCardChanges(deckId: string, changes: DeckCardChanges): ApiDeck {
  const deck = getGuestApiDeck();
  const removed = new Set(changes.removeCardIds);
  const clearedSlots = changes.clearCommandSlots ?? [];
  const quantities = new Map(changes.quantityChanges.map((change) => [change.cardId, change.quantity]));
  const printings = new Map(changes.printingChanges?.map(({ cardId, ...printing }) => [cardId, printing]));
  const kept = deck.cards
    .filter((card) => !removed.has(card.id))
    .filter(
      (card) => !clearedSlots.some((slot) => rowFillsCommandSlot(card, slot))
    )
    .map((card) => ({ ...card, ...printings.get(card.id), quantity: quantities.get(card.id) ?? card.quantity }));
  const added = changes.addCards.map((payload) =>
    guestRowFromPayload(deckId, guestRowId(payload), payload)
  );
  return { ...deck, ...changes.commandZone, cards: [...kept, ...added] };
}

/**
 * A guest row id that two rows of one change set cannot share.
 *
 * @param payload - the card being added
 * @returns its printing, its role in the deck and its zone
 */
function guestRowId(payload: AddCardPayload): string {
  let role = "card";
  if (payload.isCommander) role = payload.isPartner ? "partner" : "commander";
  else if (payload.category === "companion") role = "companion";
  return `${payload.scryfallId}:${role}:${payload.zone ?? "main"}`;
}

/**
 * Applies a set of row changes to a deck atomically: either every change is
 * saved or none is. The guest deck keeps no version, so its answer carries
 * none.
 *
 * @param deckId - deck to change
 * @param changes - rows to remove, resize, reprint and add, the command zone,
 *   and the deck version the client read
 * @returns the deck with all its cards and its new `version`, as saved
 * @throws When the server refused the change set (400, 409 for a stale copy,
 *   500); the deck is then unchanged
 */
export async function applyCardChanges(
  deckId: string,
  changes: DeckCardChanges
): Promise<ApiDeck> {
  if (isGuestDeckId(deckId)) return applyGuestCardChanges(deckId, changes);
  const res = await fetch(`/api/decks/${deckId}/cards`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(changes),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) await handleApiError(res, "applyCardChanges");
  return res.json();
}

/**
 * One change of the command zone, which the server stores in one transaction
 * (`PATCH /api/decks/[id]/command-zone`): the rows that leave, the rows that
 * enter and the deck fields that record the result.
 */
export interface CommandZoneChangeRequest {
  /** Main-deck rows that leave with the change, such as a promoted card's row. */
  readonly removeCardIds: readonly string[];
  /** Slots whose rows are removed, whichever rows hold them. */
  readonly clearCommandSlots: readonly CommandSlot[];
  /** The rows that fill the changed slots. */
  readonly addCards: readonly AddCardPayload[];
  /** The deck fields to write; an absent key keeps the stored value. */
  readonly commandZone: Partial<CommandZonePatch>;
  /** The deck version the client last read; absent means "do not check". */
  readonly expectedVersion?: number;
}

/** What a saved command-zone change answers: the rows it added, in the order sent, and the deck's new version. */
export interface CommandZoneSaved extends VersionedAnswer {
  readonly cards: ApiDeckCard[];
}

/**
 * Changes the command zone atomically: either every row and field of the
 * change is saved or none is. The guest deck keeps no version, so its answer
 * carries none, and rows whose id is their printing id, as `addCard` does.
 *
 * @param deckId - deck to change
 * @param change - rows to remove and add, and the deck fields to write
 * @returns the added rows and the deck's new version
 * @throws When the server refused the change (400, 409 for a stale copy, 500); the deck is then unchanged
 */
export async function changeCommandZone(
  deckId: string,
  change: CommandZoneChangeRequest
): Promise<CommandZoneSaved> {
  if (isGuestDeckId(deckId)) {
    return {
      cards: change.addCards.map((payload) =>
        guestRowFromPayload(deckId, payload.scryfallId, payload)
      ),
    };
  }
  const res = await fetch(`/api/decks/${deckId}/command-zone`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change),
    signal: AbortSignal.timeout(DECK_WRITE_TIMEOUT_MS),
  });
  if (!res.ok) await handleApiError(res, "changeCommandZone");
  return res.json();
}

function normalizeCardCategory(category: string | undefined): CardCategory {
  const categories: readonly CardCategory[] = [
    "commander",
    "companion",
    "creature",
    "instant",
    "sorcery",
    "artifact",
    "enchantment",
    "planeswalker",
    "land",
    "ramp",
    "draw",
    "removal",
    "boardWipe",
    "winCondition",
    "protection",
    "other",
  ];
  return categories.find((candidate) => candidate === category) ?? "other";
}
