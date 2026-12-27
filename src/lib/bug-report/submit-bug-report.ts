/**
 * Receives a problem report: cleans its texts, checks the deck it names and
 * stores it once (I-52 requirements 2.4, 3.3 and 3.5).
 *
 * Use case. The route has checked the body's shape and the rate limits.
 *
 * @module bug-report/submit-bug-report
 */
import type { DeckFactsReader } from "@/lib/community/deck-action-ports";
import {
  canViewDeck,
  DECK_ACCESS_BY_ID,
} from "@/lib/community/deck-visibility-policy";
import { cleanBugReport, type BugReport } from "./bug-report";
import type { BugReportStore } from "./bug-report-store";

/** What the use case works with. */
export interface SubmitBugReportPorts {
  readonly reports: BugReportStore;
  readonly decks: DeckFactsReader;
}

/** A checked body and the account its request came with. */
export interface SubmitBugReportCommand {
  readonly report: BugReport;
  /** The signed-in account, or null. */
  readonly viewerId: string | null;
}

/** What became of a report. */
export type SubmitBugReportResult =
  | { readonly kind: "stored"; readonly reference: string }
  /** The same report had already arrived: its sender did not get the answer. */
  | { readonly kind: "already-stored"; readonly reference: string }
  /** The deck is gone, or private to someone else. Nothing is stored. */
  | { readonly kind: "deck-unavailable" };

/**
 * Stores a report.
 *
 * The report is linked to the account only when it says so: the form showed
 * its sender "signed in", or it stays anonymous.
 */
export async function submitBugReport(
  { report, viewerId }: SubmitBugReportCommand,
  { reports, decks }: SubmitBugReportPorts
): Promise<SubmitBugReportResult> {
  const senderId = report.context.signedIn ? viewerId : null;
  if (
    report.deckId !== null &&
    !(await mayAttach(report.deckId, senderId, decks))
  ) {
    return { kind: "deck-unavailable" };
  }

  const cleaned = cleanBugReport(report);
  const added = await reports.add({ report: cleaned, senderId });
  return {
    kind: added ? "stored" : "already-stored",
    reference: report.reference,
  };
}

/** Whether the deck is the sender's own or public. A missing deck and a private one answer alike. */
async function mayAttach(
  deckId: string,
  senderId: string | null,
  decks: DeckFactsReader
): Promise<boolean> {
  const deck = await decks.readDeckFacts(deckId);
  return (
    deck !== null && canViewDeck(deck, senderId, DECK_ACCESS_BY_ID).allowed
  );
}
