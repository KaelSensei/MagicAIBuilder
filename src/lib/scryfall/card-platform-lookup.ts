/**
 * The platform lookup (I-50 slice 1): Arena and MTGO facts for a list of
 * printings.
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
}

/** The lookup's answer. */
export type PlatformLookup = PlatformFound | ScryfallBlocked;

/**
 * Platform facts for the printings named by `ids`.
 *
 * Every card is read in one call to the card reader, and every set in one
 * call to the set reader, so an adapter can batch its own requests. When
 * either read ends blocked, the lookup ends blocked: a partial answer would
 * list printings as missing that Scryfall does have.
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
  const setsRead = await readers.sets.read(setCodesOf(cardsRead.cards));
  if (setsRead.kind === "blocked") return setsRead;
  return platformFacts(ids, cardsRead.cards, setsRead.sets);
}

function platformFacts(
  ids: readonly string[],
  cards: readonly PlatformCardSource[],
  sets: ReadonlyMap<string, PlatformSetSource>
): PlatformFound {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const found: CardPlatformInfo[] = [];
  const missing: string[] = [];
  for (const id of ids) {
    const card = byId.get(id);
    const info = card ? cardPlatformInfo(card, setOf(card, sets)) : null;
    if (info?.kind === "known") found.push(info);
    else missing.push(id);
  }
  return { kind: "found", cards: found, missing };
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
