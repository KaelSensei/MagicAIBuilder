/**
 * The set of each owned printing, kept in this browser, so that only new cards
 * are asked for again: a printing never changes set, and a large collection
 * takes Scryfall a while (I-06).
 *
 * Collection context, browser side. Stored by set, `{"mh2": ["Modern Horizons
 * 2", "<printing id>", …]}`: 20,000 printings (`MAX_COLLECTION_ROWS`) take some
 * 800,000 characters.
 *
 * @module collection/printing-sets-memory
 */
import { isRecord } from "@/lib/guards";
import type { CardSet, PrintingSets } from "./collection-sets";

const KEY = "mab-printing-sets";

/** @returns the sets this browser remembers; none when it holds something else, or blocks its storage */
export function rememberedPrintingSets(): PrintingSets {
  try {
    return parse(JSON.parse(globalThis.localStorage.getItem(KEY) ?? "{}"));
  } catch {
    // Blocked storage or broken text: the sets are read again.
    return new Map();
  }
}

/** An entry that is not a name and its printings is left out. */
function parse(stored: unknown): PrintingSets {
  const sets = new Map<string, CardSet>();
  if (!isRecord(stored)) return sets;
  for (const [code, entry] of Object.entries(stored)) {
    if (!Array.isArray(entry)) continue;
    const words: readonly unknown[] = entry;
    if (!words.every((word) => typeof word === "string")) continue;
    const [name, ...ids] = words;
    if (name === undefined) continue;
    for (const id of ids) sets.set(id, { code, name });
  }
  return sets;
}

/**
 * Remembers the sets of the owned printings, and forgets the others. A printing
 * without a known set is not kept: the catalog may know it on the next visit.
 *
 * @param known - the sets read so far
 * @param owned - the Scryfall ids of the player's printings
 */
export function rememberPrintingSets(
  known: PrintingSets,
  owned: Iterable<string>
): void {
  const byCode: Record<string, string[]> = {};
  for (const id of new Set(owned)) {
    const set = known.get(id);
    if (!set) continue;
    byCode[set.code] ??= [set.name];
    byCode[set.code]?.push(id);
  }
  try {
    globalThis.localStorage.setItem(KEY, JSON.stringify(byCode));
  } catch {
    // Blocked or full storage: the sets apply until the page closes.
  }
}
