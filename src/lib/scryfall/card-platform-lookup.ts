/**
 * The platform lookup (I-50 slice 1): Arena and MTGO facts for a list of
 * printings, and the facts of the tokens, game helpers and meld results they
 * bring to the table (I-50 requirements 4.4 and 4.6).
 *
 * Application layer. It reads printings and sets through two ports and turns
 * each printing into `CardPlatformInfo`. The adapters behind the ports decide
 * where the data comes from (`platform-card-reader.ts`,
 * `platform-set-reader.ts`); this module never calls Scryfall or the database.
 *
 * @module scryfall/card-platform-lookup
 */
import {
  cardPlatformInfo,
  type CardPlatformInfo,
  type PlatformCardSource,
  type PlatformSetSource,
} from "./card-platform";
import { relatedCards } from "./related-cards";

/**
 * Scryfall refuses requests for its rate limit, so nothing more can be read
 * until the wait is over.
 */
export interface ScryfallBlocked {
  readonly kind: "blocked";
  /** Milliseconds until Scryfall may be asked again; at least 1000. */
  readonly retryAfterMs: number;
}

/** What a card reader found. */
export interface PlatformCardsFound {
  readonly kind: "read";
  /** The printings found, in any order. An id with no printing is absent. */
  readonly cards: readonly PlatformCardSource[];
}

/** How a card read ended. */
export type PlatformCardsRead = PlatformCardsFound | ScryfallBlocked;

/** Port: reads printings by Scryfall id. */
export interface PlatformCardReader {
  /** @param ids - distinct Scryfall ids */
  readonly read: (ids: readonly string[]) => Promise<PlatformCardsRead>;
}

/** What a set reader found. */
export interface PlatformSetsFound {
  readonly kind: "read";
  /** Sets by Scryfall set code. A code with no set is absent. */
  readonly sets: ReadonlyMap<string, PlatformSetSource>;
}

/** How a set read ended. */
export type PlatformSetsRead = PlatformSetsFound | ScryfallBlocked;

/** Port: reads Scryfall sets by set code. */
export interface PlatformSetReader {
  /** @param codes - distinct Scryfall set codes */
  readonly read: (codes: readonly string[]) => Promise<PlatformSetsRead>;
}

/** The two ports the lookup reads through. */
export interface PlatformReaders {
  readonly cards: PlatformCardReader;
  readonly sets: PlatformSetReader;
}

/** The facts the lookup found, and the ids it found nothing for. */
export interface PlatformFound {
  readonly kind: "found";
  /** The facts of each printing found, in the order the ids were asked. */
  readonly cards: readonly CardPlatformInfo[];
  /**
   * The asked ids no printing was found for, in the order they were asked:
   * Scryfall does not know them, or the request for them failed.
   */
  readonly missing: readonly string[];
  /**
   * The facts of the printings the asked ones bring to the table (their
   * tokens, game helpers and meld results, `CardPlatformInfo.related`), in the
   * order the asked printings list them, at most 75. A related printing that
   * was asked is in `cards` instead; one that was not found is left out, and
   * never listed as missing.
   */
  readonly related: readonly CardPlatformInfo[];
}

/** The lookup's answer. */
export type PlatformLookup = PlatformFound | ScryfallBlocked;

/**
 * The most related printings one lookup reads: the identifiers of one
 * Scryfall `/cards/collection` request (75,
 * https://scryfall.com/docs/api/cards/collection, read 2026-11-10). The card
 * cache does not spare it: it keeps no card over 50 KB (`cache-limits.ts`),
 * and a common token such as Treasure, which lists every card that makes it,
 * is about 96 KB (read 2026-12-20). So the related read usually adds one
 * collection request to the asked printings' four (`cards-platform` in `lib/rate-limit/limits.ts`). A Commander deck's tokens and game helpers
 * rarely come near it; the ones past it are left out.
 */
const MAX_RELATED_READS = 75;

/**
 * Platform facts for the printings named by `ids`, and for the printings they
 * bring to the table.
 *
 * The asked cards are read in one call to the card reader, then their sets in
 * one call to the set reader, then their related printings that were not
 * asked in one more call to the card reader, when they have any. A related
 * printing's platform set codes are read only when its set is an asked
 * printing's; otherwise they are `unread`, as no export writes a token's
 * platform code. An adapter can batch its own requests. When the asked cards' read or the set read ends blocked, the
 * lookup ends blocked: a partial answer would list printings as missing that
 * Scryfall does have. A related read that ends blocked does not: the answer
 * then holds no related printing.
 *
 * @param ids - distinct Scryfall ids
 * @param readers - where printings and sets are read from
 */
export async function lookUpCardPlatforms(
  ids: readonly string[],
  readers: PlatformReaders
): Promise<PlatformLookup> {
  const cardsRead = await readers.cards.read(ids);
  if (cardsRead.kind === "blocked") return cardsRead;
  // The sets list before the related printings: once Scryfall refuses one request it refuses the
  // next ones for its wait, and a refused related read must not refuse the asked printings' sets.
  const setsRead = await readers.sets.read(setCodesOf(cardsRead.cards));
  if (setsRead.kind === "blocked") return setsRead;
  const relatedIds = relatedIdsOf(ids, cardsRead.cards);
  const relatedFound = await readRelated(relatedIds, readers.cards);
  const asked = platformFacts(ids, cardsRead.cards, setsRead.sets);
  const related = platformFacts(relatedIds, relatedFound, setsRead.sets);
  return { kind: "found", ...asked, related: related.cards };
}

/**
 * The related printings found. A related read Scryfall refuses finds none:
 * the asked printings' facts are the answer, and their related printings are
 * extras an export can do without.
 */
async function readRelated(
  ids: readonly string[],
  reader: PlatformCardReader
): Promise<readonly PlatformCardSource[]> {
  if (ids.length === 0) return [];
  const read = await reader.read(ids);
  return read.kind === "read" ? read.cards : [];
}

/**
 * The related printings of the asked ones found, each once; an asked one is
 * left out, as its facts are already among the asked printings'.
 */
function relatedIdsOf(
  ids: readonly string[],
  cards: readonly PlatformCardSource[]
): readonly string[] {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const asked = new Set(ids);
  const related = new Set<string>();
  for (const id of ids) {
    const card = byId.get(id);
    if (card === undefined) continue;
    for (const { scryfallId } of relatedCards(card)) {
      if (!asked.has(scryfallId)) related.add(scryfallId);
    }
  }
  return [...related].slice(0, MAX_RELATED_READS);
}

function platformFacts(
  ids: readonly string[],
  cards: readonly PlatformCardSource[],
  sets: ReadonlyMap<string, PlatformSetSource>
): Pick<PlatformFound, "cards" | "missing"> {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const found: CardPlatformInfo[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const card = byId.get(id);
    const info = card ? cardPlatformInfo(card, setOf(card, sets)) : null;
    if (info?.kind === "known") found.push(info);
    else missing.push(id);
  }
  return { cards: found, missing };
}

function setCodesOf(cards: readonly PlatformCardSource[]): readonly string[] {
  const codes = new Set<string>();
  for (const card of cards) {
    if (card.set) codes.add(card.set);
  }
  return [...codes];
}

function setOf(
  card: PlatformCardSource,
  sets: ReadonlyMap<string, PlatformSetSource>
): PlatformSetSource | null {
  if (!card.set) return null;
  return sets.get(card.set) ?? null;
}
