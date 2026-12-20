/**
 * Platform facts for one printing (I-50 slice 1).
 *
 * Arena and Magic Online set codes come from the Scryfall set object
 * (`arena_code`, `mtgo_code`; https://scryfall.com/docs/api/sets, read
 * 2026-11-10). Dominaria is `dom` on Scryfall and `dar` on both platforms.
 * A missing set is not filled in with the Scryfall code, and it is told apart
 * from a set with no platform code (`platformSetCodes`), so an exporter can
 * write neither code rather than a Scryfall code the platform may not know.
 * A missing Arena id is null, not zero.
 *
 * @module scryfall/card-platform
 */
import {
  cardPictures,
  type CardPicture,
  type PicturedCard,
} from "./card-pictures";
import { relatedCards, type RelatedCard } from "./related-cards";

/** How long a set's platform codes may be reused. */
export const SET_CODE_TTL_MS = 24 * 60 * 60 * 1000;

/** A game a platform export understands. */
export type PlatformGame = "paper" | "arena" | "mtgo";

/** The printing fields this slice reads. */
export interface PlatformCardSource extends PicturedCard {
  readonly id: string;
  readonly oracle_id?: string | null;
  readonly set?: string | null;
  readonly collector_number?: string | null;
  readonly games?: readonly string[] | null;
  readonly arena_id?: number | null;
  readonly mtgo_id?: number | null;
  readonly layout?: string | null;
  readonly legalities?: { readonly brawl?: string | null } | null;
  /** Scryfall's related parts, read as untrusted: each entry is checked before use. */
  readonly all_parts?: unknown;
}

/** Arena and MTGO codes for one Scryfall set. */
export interface PlatformSetSource {
  readonly code: string;
  readonly arena_code?: string | null;
  readonly mtgo_code?: string | null;
}

/**
 * Whether a printing's Arena and MTGO set codes were read from its set object:
 * `read`, so a null code means the set has none; or `unread`, because the
 * set object could not be loaded (Scryfall's `/sets` read failed) or the
 * printing names no set, so both codes are null and unknown.
 */
export type PlatformSetCodes = "read" | "unread";

/** Facts an exporter can use without calling Scryfall again. */
export interface CardPlatformInfo {
  readonly kind: "known";
  readonly scryfallId: string;
  readonly oracleId: string | null;
  readonly setCode: string | null;
  readonly collectorNumber: string | null;
  readonly games: readonly PlatformGame[];
  readonly arenaId: number | null;
  readonly mtgoId: number | null;
  /** Whether `arenaSetCode` and `mtgoSetCode` come from the set object. */
  readonly platformSetCodes: PlatformSetCodes;
  readonly arenaSetCode: string | null;
  readonly mtgoSetCode: string | null;
  readonly brawlLegal: boolean | null;
  readonly artist: string | null;
  readonly layout: string | null;
  /** The printing's pictures, front first; empty when Scryfall has none (`cardPictures`). */
  readonly pictures: readonly CardPicture[];
  /** The tokens, game helpers and meld result the printing brings to the table. */
  readonly related: readonly RelatedCard[];
}

/** Why a printing did not become platform info. */
export type CardPlatformRejection = {
  readonly kind: "rejected";
  readonly reason: "missing-id";
};

/**
 * Read one printing's platform facts.
 *
 * @param card - the Scryfall card fields this slice uses
 * @param set - the set object, or null when it could not be loaded; with no
 *   set object, or another set's, the platform set codes are `unread`
 * @returns the facts, or `missing-id` when the card has no Scryfall id
 */
export function cardPlatformInfo(
  card: PlatformCardSource,
  set: PlatformSetSource | null
): CardPlatformInfo | CardPlatformRejection {
  if (card.id.length === 0) return { kind: "rejected", reason: "missing-id" };
  return {
    kind: "known",
    scryfallId: card.id,
    oracleId: textOrNull(card.oracle_id),
    setCode: textOrNull(card.set),
    collectorNumber: textOrNull(card.collector_number),
    games: platformGames(card.games),
    arenaId: wholeId(card.arena_id),
    mtgoId: wholeId(card.mtgo_id),
    ...platformSetCodesOf(card, set),
    brawlLegal: brawlOf(card.legalities?.brawl),
    artist: textOrNull(card.artist),
    layout: textOrNull(card.layout),
    pictures: cardPictures(card),
    related: relatedCards(card),
  };
}

type SetCodeFacts = Pick<
  CardPlatformInfo,
  "platformSetCodes" | "arenaSetCode" | "mtgoSetCode"
>;

const UNREAD_SET_CODES: SetCodeFacts = {
  platformSetCodes: "unread",
  arenaSetCode: null,
  mtgoSetCode: null,
};

/** The platform codes of `card`'s set, or none read when `set` is not its set. */
function platformSetCodesOf(
  card: PlatformCardSource,
  set: PlatformSetSource | null
): SetCodeFacts {
  if (set === null || set.code !== card.set) return UNREAD_SET_CODES;
  return {
    platformSetCodes: "read",
    arenaSetCode: textOrNull(set.arena_code),
    mtgoSetCode: textOrNull(set.mtgo_code),
  };
}

function textOrNull(value: string | null | undefined): string | null {
  if (value === undefined || value === null || value.length === 0) return null;
  return value;
}

function wholeId(value: number | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 0) return null;
  return value;
}

function platformGames(
  values: readonly string[] | null | undefined
): readonly PlatformGame[] {
  if (values === undefined || values === null) return [];
  const games: PlatformGame[] = [];
  for (const value of values) {
    if (isPlatformGame(value)) games.push(value);
  }
  return games;
}

function isPlatformGame(value: string): value is PlatformGame {
  return value === "paper" || value === "arena" || value === "mtgo";
}

function brawlOf(value: string | null | undefined): boolean | null {
  if (value === "legal") return true;
  if (value === "not_legal" || value === "banned" || value === "restricted")
    return false;
  return null;
}
