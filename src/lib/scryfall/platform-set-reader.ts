/**
 * Where the platform lookup (I-50 slice 1) reads set codes from: Scryfall's
 * `/sets` list, read once and reused for 24 hours.
 *
 * One list holds the Arena and MTGO codes of every set, so a server instance
 * asks Scryfall for it at most once a day, however many cards its lookups
 * name. It is asked through `getAllSets`, in its turn in the runtime's
 * Scryfall queue. A failed read is logged and not remembered: the cards are
 * then answered without platform set codes, and the next lookup asks again.
 * A read Scryfall refuses for its rate limit ends `blocked`, with the wait.
 *
 * @module scryfall/platform-set-reader
 */
import "server-only";
import { isRecord } from "@/lib/guards";
import { logger } from "@/lib/logger";
import { SET_CODE_TTL_MS, type PlatformSetSource } from "./card-platform";
import type { PlatformSetReader } from "./card-platform-lookup";
import { getAllSets } from "./client";
import { rateLimitWaitMs } from "./rate-limit-wait";

const LOG_CONTEXT = "Platform set reader";

/** What the set reader reads through. */
export interface ScryfallSetsSource {
  /**
   * Every set Scryfall lists: `getAllSets` in production. Each entry is
   * checked before use, so they are `unknown`.
   */
  readonly loadSets: () => Promise<readonly unknown[]>;
  /** The clock, in milliseconds, the 24 hours are measured on. */
  readonly now: () => number;
}

type SetsByCode = ReadonlyMap<string, PlatformSetSource>;

/**
 * A set reader that keeps Scryfall's sets list for `SET_CODE_TTL_MS`.
 *
 * Lookups that arrive while the list is being read share that one request.
 *
 * @param source - the sets list and the clock
 */
export function setsFromScryfall(
  source: ScryfallSetsSource
): PlatformSetReader {
  let remembered: {
    readonly at: number;
    readonly sets: Promise<SetsByCode>;
  } | null = null;

  async function currentSets(): Promise<SetsByCode> {
    const now = source.now();
    if (remembered === null || now - remembered.at >= SET_CODE_TTL_MS) {
      remembered = { at: now, sets: loadSetsByCode(source) };
    }
    const entry = remembered;
    try {
      return await entry.sets;
    } catch (error) {
      if (remembered === entry) remembered = null;
      throw error;
    }
  }

  return {
    read: async (codes) => {
      if (codes.length === 0) return { kind: "read", sets: new Map() };
      try {
        return { kind: "read", sets: pick(await currentSets(), codes) };
      } catch (error) {
        const waitMs = rateLimitWaitMs(error, source.now());
        if (waitMs !== null) return { kind: "blocked", retryAfterMs: waitMs };
        logger.warn("Scryfall sets list failed", LOG_CONTEXT, error);
        return { kind: "read", sets: new Map() };
      }
    },
  };
}

/** The reader `GET /api/cards/platform` uses. */
export const platformSetsFromScryfall: PlatformSetReader = setsFromScryfall({
  loadSets: getAllSets,
  now: () => Date.now(),
});

async function loadSetsByCode(source: ScryfallSetsSource): Promise<SetsByCode> {
  const listed = await source.loadSets();
  const sets = new Map<string, PlatformSetSource>();
  for (const entry of listed) {
    const set = readSet(entry);
    if (set) sets.set(set.code, set);
  }
  return sets;
}

function pick(all: SetsByCode, codes: readonly string[]): SetsByCode {
  const picked = new Map<string, PlatformSetSource>();
  for (const code of codes) {
    const set = all.get(code);
    if (set) picked.set(code, set);
  }
  return picked;
}

function readSet(value: unknown): PlatformSetSource | null {
  if (
    !isRecord(value) ||
    typeof value.code !== "string" ||
    value.code.length === 0
  )
    return null;
  return {
    code: value.code,
    arena_code: typeof value.arena_code === "string" ? value.arena_code : null,
    mtgo_code: typeof value.mtgo_code === "string" ? value.mtgo_code : null,
  };
}
