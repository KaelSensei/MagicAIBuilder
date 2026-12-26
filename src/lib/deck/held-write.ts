/**
 * One deck write that waits while the site cannot save, and how to tell from
 * the deck read back whether an earlier attempt at it landed (I-71 slice 11).
 *
 * Deck building (application), free of I/O. When a held write is sent again, and in
 * which order, is `saving-pause.ts`, which says why the deck is read back.
 *
 * @module deck/held-write
 */
import type { ApiDeck } from "@/lib/db/deck-api";
import type { DeckWriteTarget } from "./deck-repository-port";

/** A write in line, whatever its answer is. */
export interface HeldWrite {
  /** The rank of the edit among all the edits made, so that an older value never lands last. */
  readonly order: number;
  /** The deck, and the version the next attempt carries. */
  target: DeckWriteTarget;
  readonly repeatable: boolean;
  /** Whether an attempt went out whose outcome is unknown. */
  mayBeSaved: boolean;
  /** Whether the server already refused a second attempt as stale. */
  wasStale: boolean;
  failuresBesideAGoodRead: number;
  /** Sends the write, and answers its caller when it is saved. */
  readonly send: (target: DeckWriteTarget) => Promise<void>;
  /** Answers the caller from the deck read back; false when the deck does not hold the edit. */
  readonly answerFrom: (deck: ApiDeck) => boolean;
  readonly giveUp: (error: unknown) => void;
}

/** Where a held write stands, once the deck was read back. */
type Standing = "saved" | "not-saved" | "conflict";

/** Tells whether the write landed, from the deck as the server holds it now. */
export function standingOf(held: HeldWrite, deck: ApiDeck): Standing {
  if (held.repeatable) return "not-saved";
  const { deckId, expectedVersion } = held.target;
  if (expectedVersion === undefined) {
    // A deck created in this page carries no version until its first write is
    // answered. The one just read makes the next attempt land at most once.
    if (held.answerFrom(deck)) return "saved";
    held.target = { deckId, expectedVersion: deck.version };
    return "not-saved";
  }
  if (deck.version === expectedVersion) return "not-saved";
  // One version on is this write, or another tab's: the edit itself can tell.
  return deck.version === expectedVersion + 1 && held.answerFrom(deck)
    ? "saved"
    : "conflict";
}
