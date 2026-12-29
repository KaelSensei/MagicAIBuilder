/**
 * What a failed request about a build says to the player.
 *
 * Deck building (ui).
 *
 * @module builder/builds/request-failure
 */
import { DeckApiError } from "@/lib/db/deck-api-answer";

/** The message under `builder.builds.dialog`, or the caller's own for any other failure. */
export function failureKind(error: unknown): "signedOut" | "tooMany" | "other" {
  const status = error instanceof DeckApiError ? error.status : null;
  if (status === 401) return "signedOut";
  return status === 429 ? "tooMany" : "other";
}
