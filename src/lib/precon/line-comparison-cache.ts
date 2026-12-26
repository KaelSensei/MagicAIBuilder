/**
 * Keeps a line's comparison for ten minutes (I-106 slice 2), unless one of its
 * signals could not be read (`kept-read.ts`).
 *
 * @module precon/line-comparison-cache
 */
import "server-only";
import { latestVersionsOf } from "@/lib/deck/precon-comparison";
import type { Catalogue } from "./catalogue";
import { readKeptTenMinutes } from "./kept-read";
import {
  hasUnavailableCells,
  type LoadLineComparison,
} from "./line-comparison";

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
    return readKeptTenMinutes({
      key: [
        "precon-line",
        line,
        ...decks.map(({ id, version }) => `${id}@${version}`),
      ],
      read: () => load(line),
      isComplete: (found) =>
        found === null || !hasUnavailableCells(found.comparison),
    });
  };
}
