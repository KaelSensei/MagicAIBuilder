/**
 * The id list of `GET /api/cards/platform` (I-50 slice 1), read from the
 * query string before anything else runs.
 *
 * Every id must have a Scryfall id's shape (`isScryfallId`): the ids become
 * card cache row keys and the identifiers of a `/cards/collection` request.
 * They are lower-cased, as Scryfall writes them and as the card cache keys
 * them, and a repeated id is kept once.
 *
 * @module scryfall/platform-ids
 */
import { isScryfallId } from "./scryfall-id";

/** The most distinct printings one request may ask for. */
export const MAX_PLATFORM_IDS = 250;

/** Why an id list was refused; also the `error` of the 400 answer. */
export type PlatformIdsRefusal = "missing-ids" | "invalid-id" | "too-many-ids";

/** The distinct ids to read, or why the list was refused. */
export type ParsedPlatformIds =
  | { readonly ok: true; readonly ids: readonly string[] }
  | { readonly ok: false; readonly reason: PlatformIdsRefusal };

/**
 * @param params - the query string; each `id` names one printing, and an
 *   empty `id` is ignored
 * @returns the distinct ids, lower-cased, in first-seen order; or
 *   `missing-ids` when none is given, `invalid-id` when one is not a
 *   Scryfall id, `too-many-ids` past `MAX_PLATFORM_IDS` distinct ids
 */
export function parsePlatformIds(params: URLSearchParams): ParsedPlatformIds {
  const given = params.getAll("id").filter((id) => id.length > 0);
  if (given.length === 0) return { ok: false, reason: "missing-ids" };
  if (!given.every(isScryfallId)) return { ok: false, reason: "invalid-id" };
  const ids = [...new Set(given.map((id) => id.toLowerCase()))];
  if (ids.length > MAX_PLATFORM_IDS) {
    return { ok: false, reason: "too-many-ids" };
  }
  return { ok: true, ids };
}
