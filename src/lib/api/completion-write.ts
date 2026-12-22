/**
 * The answer to a card write that comes from a completion and no longer fits (I-76 slice 8).
 *
 * @module api/completion-write
 */
import "server-only";
import type { NextResponse } from "next/server";
import { jsonError } from "@/lib/api/route-kit";
import {
  checkCompletionWrite,
  type CompletionRow,
} from "@/lib/deck/completion-write-check";

/** What a card write says of itself, and the rows it adds. */
export interface MarkedWrite {
  /** True when the completion page chose the cards; a player's own edit is never judged. */
  readonly fromCompletion: boolean | undefined;
  readonly rows: readonly CompletionRow[];
}

/**
 * Judges the write before anything is stored.
 *
 * @param deckId - a deck of the signed-in player
 * @returns null when the write may go on; 422 when a card may no longer be proposed; 424 when
 *   Scryfall gave no data to judge with, which a client may try again: nothing was written
 */
export async function completionWriteRefusal(
  deckId: string,
  { fromCompletion, rows }: MarkedWrite
): Promise<NextResponse | null> {
  if (fromCompletion !== true) return null;
  const check = await checkCompletionWrite(deckId, rows);
  switch (check) {
    case "allowed":
      return null;
    case "refused":
      return jsonError(422, "A proposed card no longer fits this deck");
    case "notChecked":
      return jsonError(424, "The proposed cards could not be checked");
    default: {
      const unknown: never = check;
      return unknown;
    }
  }
}
