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

/** What a card reader found. */
export interface PlatformCardsRead {
  readonly kind: "read";
  /** The printings found, in any order. An id with no printing is absent. */
  readonly cards: readonly PlatformCardSource[];
}

/** Port: reads printings by Scryfall id. */
export interface PlatformCardReader {
  /** @param ids - distinct Scryfall ids */
  readonly read: (ids: readonly string[]) => Promise<PlatformCardsRead>;
}

/** What a set reader found. */
export interface PlatformSetsRead {
  readonly kind: "read";
  /** Sets by Scryfall set code. A code with no set is absent. */
  readonly sets: ReadonlyMap<string, PlatformSetSource>;
}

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

/** The lookup's answer. */
export interface PlatformLookup {
  readonly kind: "found";
  /** The facts of each printing found, in the order the ids were asked. */
  readonly cards: readonly CardPlatformInfo[];
  /**
   * The asked ids no printing was found for, in the order they were asked:
   * Scryfall does not know them, or the request for them failed.
   */
  readonly missing: readonly string[];
}

/**
 * Platform facts for the printings named by `ids`.
 *
 * Every card is read in one call to the card reader, and every set in one
 * call to the set reader, so an adapter can batch its own requests.
 *
 * @param ids - distinct Scryfall ids
 * @param readers - where printings and sets are read from
 */
export async function lookUpCardPlatforms(
  ids: readonly string[],
  readers: PlatformReaders
): Promise<PlatformLookup> {
  const { cards } = await readers.cards.read(ids);
  const { sets } = await readers.sets.read(setCodesOf(cards));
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
