/**
 * The browser's read of `GET /api/cards/platform` (I-50 slice 1): the
 * platform facts of a deck's printings and of the printings they bring to the
 * table, which an export context holds (I-50 requirements 2.1, 4.4, 4.6).
 *
 * Card catalog, browser side. The route answers at most 250 printings a
 * request (`MAX_PLATFORM_IDS`) and refuses a whole list for one malformed id,
 * so this module drops malformed ids, sends each distinct id once, and splits
 * the rest into requests of 250 sent together. Zod checks the answer at the
 * boundary (ADR 0003). Not responsible for: building the export context
 * (`exportContextOf`), caching (the caller's TanStack Query) or reading
 * Scryfall (the route does, on the server, I-50 requirement 2.2).
 *
 * @module scryfall/platform-client
 */
import { z } from "zod";
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type {
  CardPlatformInfo,
  PlatformGame,
  PlatformSetCodes,
} from "./card-platform";
import { MAX_PLATFORM_IDS } from "./platform-ids";
import type { RelatedCard } from "./related-cards";
import { isScryfallId } from "./scryfall-id";

const PLATFORM_GAMES = [
  "paper",
  "arena",
  "mtgo",
] as const satisfies readonly PlatformGame[];

const PLATFORM_SET_CODES = [
  "read",
  "unread",
] as const satisfies readonly PlatformSetCodes[];

const RELATED_ROLES = [
  "piece",
  "meldResult",
] as const satisfies readonly RelatedCard["role"][];

/** One printing's facts, as the route sends `CardPlatformInfo`. */
const cardPlatformInfoSchema = z.object({
  kind: z.literal("known"),
  scryfallId: z.string(),
  oracleId: z.string().nullable(),
  setCode: z.string().nullable(),
  collectorNumber: z.string().nullable(),
  games: z.array(z.enum(PLATFORM_GAMES)),
  arenaId: z.number().nullable(),
  mtgoId: z.number().nullable(),
  platformSetCodes: z.enum(PLATFORM_SET_CODES),
  arenaSetCode: z.string().nullable(),
  mtgoSetCode: z.string().nullable(),
  brawlLegal: z.boolean().nullable(),
  artist: z.string().nullable(),
  layout: z.string().nullable(),
  pictures: z.array(
    z.object({ imageUrl: z.string(), artist: z.string().nullable() })
  ),
  related: z.array(
    z.object({
      role: z.enum(RELATED_ROLES),
      scryfallId: z.string(),
      name: z.string(),
    })
  ),
}) satisfies z.ZodType<CardPlatformInfo>;

/**
 * The route's 200 answer: the printings found, the ids it found none for, and
 * the printings found that the asked ones bring to the table.
 */
const platformAnswerSchema = z.object({
  cards: z.array(cardPlatformInfoSchema),
  missing: z.array(z.string()),
  related: z.array(cardPlatformInfoSchema),
});

/**
 * The ids a platform read sends: each well-formed Scryfall id once, sorted,
 * so the same printings always make the same request.
 *
 * @param scryfallIds - the printings of a deck; absent and malformed ids are
 *   dropped, since the route would refuse the whole list for one of them
 * @returns the distinct well-formed ids, sorted
 */
export function platformRequestIds(
  scryfallIds: readonly (string | undefined)[]
): readonly string[] {
  const ids = new Set<string>();
  for (const id of scryfallIds) {
    if (id !== undefined && isScryfallId(id)) ids.add(id);
  }
  return [...ids].sort((left, right) => left.localeCompare(right));
}

/**
 * Reads the platform facts of `ids`, in requests of at most 250 ids sent at
 * the same time.
 *
 * @param ids - distinct well-formed Scryfall ids, from
 *   {@link platformRequestIds}
 * @returns the facts of every printing the route found, then the facts of
 *   the printings they bring to the table (tokens, game helpers, meld
 *   results), so one export context holds both; a printing the route did not
 *   find is absent
 * @throws when a request fails, answers an error status, outlasts the
 *   request deadline or sends an unexpected shape
 */
export async function fetchCardPlatforms(
  ids: readonly string[]
): Promise<readonly CardPlatformInfo[]> {
  const answers = await Promise.all(batchesOf(ids).map(readPlatformBatch));
  return answers.flat();
}

function batchesOf(ids: readonly string[]): readonly (readonly string[])[] {
  const batches: (readonly string[])[] = [];
  for (let start = 0; start < ids.length; start += MAX_PLATFORM_IDS) {
    batches.push(ids.slice(start, start + MAX_PLATFORM_IDS));
  }
  return batches;
}

function readPlatformBatch(
  ids: readonly string[]
): Promise<readonly CardPlatformInfo[]> {
  const query = new URLSearchParams(ids.map((id) => ["id", id]));
  return withRequestDeadline(async (signal) => {
    const response = await fetch(`/api/cards/platform?${query}`, { signal });
    if (!response.ok) {
      throw new Error(`Platform read failed with HTTP ${response.status}`);
    }
    const answer = platformAnswerSchema.safeParse(await response.json());
    if (!answer.success) {
      throw new Error("Platform read sent an unexpected answer");
    }
    return [...answer.data.cards, ...answer.data.related];
  });
}
