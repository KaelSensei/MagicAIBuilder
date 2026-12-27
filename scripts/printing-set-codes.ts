/**
 * `pnpm printing:set-codes`: does Scryfall list a Secret Lair or The List set
 * that `src/lib/printing/set-code-lists.ts` does not know (I-57 requirement 1.5)?
 *
 * One request to Scryfall. Exit 0 when the lists match, 1 when one needs a
 * review, with a line per code; a failed request also ends in an error. The
 * requirement asks for it every week: no schedule runs it yet.
 *
 * @module scripts/printing-set-codes
 */
import { z } from "zod";
import { USER_AGENT } from "../src/lib/http";
import { setCodeReport } from "../src/lib/printing/set-code-check";
import { SCRYFALL_API } from "../src/lib/scryfall/constants";

const TIMEOUT_MS = 30_000;

/** Scryfall's list of sets, in one page (https://scryfall.com/docs/api/sets/all, read 2026-12-27). */
const setListSchema = z.object({
  has_more: z.literal(false),
  data: z.array(z.object({ code: z.string(), name: z.string() })).min(1),
});

async function main(): Promise<void> {
  const url = `${SCRYFALL_API}/sets`;
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const { data: sets } = setListSchema.parse(await response.json());

  const report = setCodeReport(sets);
  if (report.length === 0) {
    console.log(`The set code lists match Scryfall's ${sets.length} sets.`);
    return;
  }
  for (const line of report) console.error(line);
  process.exitCode = 1;
}

void main();
