/**
 * Browser client of a deck's printing review, `/api/decks/[id]/printings` (I-57 slice 9).
 *
 * Deck building. The refusals a player can act on are values; any other failure rejects with a
 * {@link DeckApiError}, as the deck client does.
 *
 * @module db/printing-review-api
 */
import type { ApplyAnswer } from "@/lib/db/change-set-api";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type {
  PrintingOrderLine,
  PrintingReviewAnswer,
} from "@/lib/deck/printing-review-answer";

/** Longest wait: the server may send Scryfall eight searches, 500 ms apart, for 100 new cards. */
const TIMEOUT_MS = 60_000;

/** The lines the player kept checked, as the route reads them. */
export interface PrintingsToApply {
  /** The deck version reviewed. */
  readonly expectedVersion: number;
  readonly snapshotName: string;
  readonly lines: readonly PrintingOrderLine[];
}

const post = (deckId: string, action: "preview" | "apply", body?: object) =>
  fetch(`/api/decks/${encodeURIComponent(deckId)}/printings/${action}`, {
    method: "POST",
    ...(body && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

/**
 * What the player's saved rule would change in a deck.
 *
 * @throws {DeckApiError} when the route refuses or fails
 */
export async function reviewPrintingRule(
  deckId: string
): Promise<PrintingReviewAnswer> {
  const response = await post(deckId, "preview");
  if (!response.ok) {
    throw new DeckApiError("reviewPrintingRule", response.status);
  }
  return response.json();
}

/**
 * Gives the checked rows their new printing, all of them or none.
 *
 * @throws {DeckApiError} when the route refuses or fails otherwise; 409 when the deck is not the one
 *   reviewed
 */
export async function applyPrintingRule(
  deckId: string,
  printings: PrintingsToApply
): Promise<ApplyAnswer> {
  const response = await post(deckId, "apply", printings);
  if (response.ok) return { kind: "applied", changeSet: await response.json() };
  if (response.status === 422 || response.status === 424) {
    const { items }: { items: readonly string[] } = await response.json();
    return { kind: response.status === 422 ? "refused" : "noData", items };
  }
  throw new DeckApiError("applyPrintingRule", response.status);
}
