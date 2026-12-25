/**
 * The answer of `GET /api/precons/lines/[line]/comparison` (I-106 slice 2).
 *
 * @module precon/line-comparison-response
 */
import { NextResponse } from "next/server";
import {
  hasUnavailableCells,
  type LoadLineComparison,
} from "./line-comparison";

/** As long as the server keeps its own copy (`line-comparison-cache.ts`). */
const KEPT_TEN_MINUTES = "public, s-maxage=600, stale-while-revalidate=60";

/**
 * @param line - the set code from the address
 * @param load - loads a line of the catalogue
 * @returns the comparison, or 404 for an unknown line. One with a signal that
 *   could not be read is never cached: the visitor asks again to get the rest
 */
export async function lineComparisonResponse(
  line: string,
  load: LoadLineComparison
): Promise<NextResponse> {
  const found = await load(line);
  if (found === null)
    return NextResponse.json({ error: "unknown-line" }, { status: 404 });
  return NextResponse.json(found, {
    headers: {
      "Cache-Control": hasUnavailableCells(found.comparison)
        ? "no-store"
        : KEPT_TEN_MINUTES,
    },
  });
}
