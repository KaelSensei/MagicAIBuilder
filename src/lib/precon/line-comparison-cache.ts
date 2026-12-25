/**
 * Keeps a line's comparison in Next's data cache, so a visit costs neither a
 * Scryfall request nor a read of the line's cards (I-106 slice 2).
 *
 * Only a complete comparison is kept: one with a signal that could not be read
 * is shown once and read again at the next visit.
 *
 * @module precon/line-comparison-cache
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { latestVersionsOf } from "@/lib/deck/precon-comparison";
import type { Catalogue } from "./catalogue";
import {
  hasUnavailableCells,
  type LineComparison,
  type LoadLineComparison,
} from "./line-comparison";

const KEPT_SECONDS = 600;

/** Carries an incomplete line past the cache, which keeps no rejected read. */
class IncompleteLine extends Error {
  constructor(readonly line: LineComparison) {
    super("A signal of the line could not be read");
    this.name = "IncompleteLine";
  }
}

/**
 * @param catalogue - the stored versions; a corrected list has its own copy, so
 *   the one of the earlier version is never served for it
 * @param load - reads a line of that catalogue
 * @returns the same loader, answered from the kept copy for ten minutes. A line
 *   the catalogue does not hold is `null` and never reaches the cache
 */
export function keptTenMinutes(
  catalogue: Catalogue,
  load: LoadLineComparison
): LoadLineComparison {
  return async (line) => {
    const decks = latestVersionsOf(catalogue, line);
    if (decks.length === 0) return null;
    const read = unstable_cache(
      async (setCode: string) => {
        const found = await load(setCode);
        if (found !== null && hasUnavailableCells(found.comparison))
          throw new IncompleteLine(found);
        return found;
      },
      ["precon-line", ...decks.map(({ id, version }) => `${id}@${version}`)],
      { revalidate: KEPT_SECONDS }
    );
    try {
      return await read(line);
    } catch (error) {
      if (error instanceof IncompleteLine) return error.line;
      throw error;
    }
  };
}
