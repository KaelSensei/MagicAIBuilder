/**
 * Reads the commitment index a browser received from
 * `GET /api/collection/commitments` (I-16 slice 6).
 *
 * A body that is not that list is refused. The caller then shows no free or
 * committed line, rather than a zero it invented.
 *
 * @module collection/read-commitment-printings
 */
import { isRecord } from "@/lib/guards";
import type { DeckCommitment, PrintingCommitment } from "./commitment-index";

/**
 * Read the printings from an untrusted JSON body.
 *
 * @param payload - the response body
 * @returns the printings, or null when the body is not the index
 */
export function readCommitmentPrintings(payload: unknown): readonly PrintingCommitment[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.printings)) return null;
  const printings: PrintingCommitment[] = [];
  for (const printing of payload.printings) {
    const read = readPrinting(printing);
    if (read === null) return null;
    printings.push(read);
  }
  return printings;
}

function readPrinting(value: unknown): PrintingCommitment | null {
  if (!isRecord(value) || typeof value.scryfallId !== "string") return null;
  if (value.scryfallId.length === 0) return null;
  if (!isCount(value.owned) || !isCount(value.committed) || !isCount(value.free)) return null;
  if (!Array.isArray(value.decks)) return null;
  const decks: DeckCommitment[] = [];
  for (const deck of value.decks) {
    const read = readDeck(deck);
    if (read === null) return null;
    decks.push(read);
  }
  return {
    scryfallId: value.scryfallId,
    owned: value.owned,
    committed: value.committed,
    free: value.free,
    decks,
  };
}

function readDeck(value: unknown): DeckCommitment | null {
  if (!isRecord(value)) return null;
  if (typeof value.deckId !== "string" || value.deckId.length === 0) return null;
  if (typeof value.deckName !== "string") return null;
  if (!isCount(value.quantity)) return null;
  return { deckId: value.deckId, deckName: value.deckName, quantity: value.quantity };
}

/** A whole number of copies from 0 through 9999, matching the commitment index. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 9999;
}
