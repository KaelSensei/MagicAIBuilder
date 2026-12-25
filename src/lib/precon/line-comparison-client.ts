/**
 * Asks the server for a line's comparison again, when a row of the page could
 * not be read (I-106 AC-106-02).
 *
 * @module precon/line-comparison-client
 */
import { isRecord } from "@/lib/guards";
import type { LineComparison } from "./line-comparison";

/**
 * @param line - the set code of the product line
 * @returns the comparison, or `null` when the server gave none
 */
export async function fetchLineComparison(
  line: string
): Promise<LineComparison | null> {
  try {
    const response = await fetch(
      `/api/precons/lines/${encodeURIComponent(line)}/comparison`
    );
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return isLineComparison(body) ? body : null;
  } catch {
    return null;
  }
}

/** Our own route's answer, told apart from a proxy's or an error page's. */
function isLineComparison(body: unknown): body is LineComparison {
  return (
    isRecord(body) &&
    isRecord(body.faces) &&
    isRecord(body.comparison) &&
    Array.isArray(body.comparison.decks) &&
    Array.isArray(body.comparison.rows)
  );
}
