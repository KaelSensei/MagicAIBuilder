/**
 * `GET /api/rules/commander`: the newest Commander announcement and the cards it moved, for the
 * bracket audit (I-48 slice 5).
 *
 * Format rules context. Public: it holds Wizards' published lists and nobody's data. The browser
 * asks for it when a player opens the audit, so the history stays out of the builder's first load.
 *
 * @module api/rules/commander
 */
import { NextResponse } from "next/server";
import { COMMANDER_ANNOUNCEMENTS } from "@/modules/format-rules";

/** GET /api/rules/commander — the rules change with a deploy, so a short cache is enough. */
export function GET(): NextResponse {
  const newest = COMMANDER_ANNOUNCEMENTS.at(-1);
  if (newest === undefined) throw new Error("no Commander announcement");
  const { date, changes } = newest;
  return NextResponse.json(
    { date, changes },
    { headers: { "Cache-Control": "public, max-age=300, must-revalidate" } }
  );
}
