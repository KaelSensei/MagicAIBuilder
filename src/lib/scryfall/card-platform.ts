/**
 * Platform facts for one printing (I-50 slice 1).
 *
 * Arena and Magic Online set codes come from the Scryfall set object
 * (`arena_code`, `mtgo_code`; https://scryfall.com/docs/api/sets, read
 * 2026-11-10). Dominaria is `dom` on Scryfall and `dar` on both platforms.
 * A missing set is not filled in with the Scryfall code. A missing Arena id
 * is null, not zero.
 *
 * @module scryfall/card-platform
 */

/** How long a set's platform codes may be reused. */
export const SET_CODE_TTL_MS = 24 * 60 * 60 * 1000;

/** A game a platform export understands. */
export type PlatformGame = "paper" | "arena" | "mtgo";

/** The printing fields this slice reads. */
export interface PlatformCardSource {
  readonly id: string;
  readonly oracle_id?: string | null;
  readonly set?: string | null;
  readonly collector_number?: string | null;
  readonly games?: readonly string[] | null;
  readonly arena_id?: number | null;
  readonly mtgo_id?: number | null;
  readonly artist?: string | null;
  readonly layout?: string | null;
  readonly legalities?: { readonly brawl?: string | null } | null;
}

/** Arena and MTGO codes for one Scryfall set. */
export interface PlatformSetSource {
  readonly code: string;
  readonly arena_code?: string | null;
  readonly mtgo_code?: string | null;
}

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
  readonly arenaSetCode: string | null;
  readonly mtgoSetCode: string | null;
  readonly brawlLegal: boolean | null;
  readonly artist: string | null;
  readonly layout: string | null;
}

/** Why a printing did not become platform info. */
export type CardPlatformRejection = { readonly kind: "rejected"; readonly reason: "missing-id" };

/**
 * Read one printing's platform facts.
 *
 * @param card - the Scryfall card fields this slice uses
 * @param set - the set object, or null when it could not be loaded
 * @returns the facts, or `missing-id` when the card has no Scryfall id
 */
export function cardPlatformInfo(
  card: PlatformCardSource,
  set: PlatformSetSource | null
): CardPlatformInfo | CardPlatformRejection {
  if (card.id.length === 0) return { kind: "rejected", reason: "missing-id" };
  const setMatches = set !== null && set.code === card.set;
  return {
    kind: "known",
    scryfallId: card.id,
    oracleId: textOrNull(card.oracle_id),
    setCode: textOrNull(card.set),
    collectorNumber: textOrNull(card.collector_number),
    games: platformGames(card.games),
    arenaId: wholeId(card.arena_id),
    mtgoId: wholeId(card.mtgo_id),
    arenaSetCode: setMatches ? textOrNull(set.arena_code) : null,
    mtgoSetCode: setMatches ? textOrNull(set.mtgo_code) : null,
    brawlLegal: brawlOf(card.legalities?.brawl),
    artist: textOrNull(card.artist),
    layout: textOrNull(card.layout),
  };
}

/**
 * Remember set codes for 24 hours. A miss is not remembered, so a later call
 * can try again.
 *
 * @param load - reads one set from the source
 * @param now - the clock, in milliseconds
 * @returns a lookup that reuses a found set until the TTL passes
 */
export function rememberSetCodes(
  load: (code: string) => Promise<PlatformSetSource | null>,
  now: () => number
): (code: string) => Promise<PlatformSetSource | null> {
  const found = new Map<string, { readonly at: number; readonly set: PlatformSetSource }>();
  return async (code) => {
    const cached = found.get(code);
    if (cached !== undefined && now() - cached.at < SET_CODE_TTL_MS) return cached.set;
    const set = await load(code);
    if (set === null) return null;
    found.set(code, { at: now(), set });
    return set;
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

function platformGames(values: readonly string[] | null | undefined): readonly PlatformGame[] {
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
  if (value === "not_legal" || value === "banned" || value === "restricted") return false;
  return null;
}
