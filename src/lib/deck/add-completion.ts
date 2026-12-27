/**
 * Adds a whole completion proposal to its deck, as one reviewed change set: the deck is saved, every
 * line is written and a record is kept, or nothing happens (I-76 requirement 8.1).
 *
 * Deck building, browser use case over `POST /api/decks/[id]/change-sets`. The page sends which
 * cards and how many basic lands; the server reads their data and checks them again.
 *
 * Not responsible for: choosing the cards (`propose-completion.ts`), the player's words, or taking
 * the cards back (`useChangeSetUndo`).
 *
 * @module deck/add-completion
 */
import { applyCompletionChangeSet } from "@/lib/db/change-set-api";
import {
  isSignedOutRefusal,
  isStaleDeckRefusal,
  mayHaveBeenSaved,
} from "@/lib/db/deck-api-answer";
import { logger } from "@/lib/logger";
import type { BasicLandCount } from "./basic-land-split";
import type { ChangeSetAnswer } from "./change-set/change-set-answer";
import type { CompletionAnswerLine } from "./completion-answer";

/** One proposed card of a batch. */
type BatchLine = Pick<CompletionAnswerLine, "scryfallId" | "name">;

/** What one click adds. */
export interface CompletionBatch {
  /** The version the proposal was made from, as the page has followed it since. */
  readonly deckVersion: number;
  /** The rule that made the proposal, kept with the change set (5.4). */
  readonly ruleVersion: number;
  readonly lines: readonly BatchLine[];
  /** The basics to give, each at least once. */
  readonly basics: readonly BasicLandCount[];
}

/** The deck a batch goes to, and the name its state before is saved under. */
export interface CompletionTarget {
  readonly deckId: string;
  readonly snapshotName: string;
}

/** The batch is in the deck, and the change set that takes it back. */
export interface CompletionAdded extends Pick<
  CompletionBatch,
  "lines" | "basics"
> {
  readonly kind: "added";
  readonly changeSet: ChangeSetAnswer;
}

/**
 * How an add ended.
 *
 * - `failed`: the server refused or could not be asked. Nothing was written.
 * - `signedOut`: the session has ended, so nothing was written.
 * - `deckChanged`: the deck is no longer the one reviewed (409), so nothing was written.
 * - `refused`: the cards named no longer fit the deck or are no longer owned (422), so nothing was
 *   written; none is named when the whole no longer fits.
 * - `noData`: Scryfall gave no data for these cards (424), so nothing was written.
 * - `unsure`: no clear answer came back; the cards may be in the deck.
 */
export type AddCompletionOutcome =
  | CompletionAdded
  | { readonly kind: "failed" | "signedOut" | "deckChanged" }
  | { readonly kind: "refused" | "noData"; readonly names: readonly string[] }
  | { readonly kind: "unsure"; readonly snapshotName: string };

/**
 * Writes every line in one request. It never rejects: each failure is an outcome, and its error goes
 * to the log.
 *
 * @param target - the deck and the snapshot's name
 * @param batch - the cards and basics to add
 * @returns how it ended
 */
export async function addCompletion(
  { deckId, snapshotName }: CompletionTarget,
  { deckVersion, ruleVersion, lines, basics }: CompletionBatch
): Promise<AddCompletionOutcome> {
  try {
    const answer = await applyCompletionChangeSet(deckId, {
      expectedVersion: deckVersion,
      ruleVersion,
      snapshotName,
      cards: lines.map(({ scryfallId }) => scryfallId),
      // The route is strict: the figures the page shows beside each basic stay here.
      basics: basics.map(({ name, count }) => ({ name, count })),
    });
    if (answer.kind === "applied") {
      return { kind: "added", changeSet: answer.changeSet, lines, basics };
    }
    const nameOf = new Map(
      lines.map(({ scryfallId, name }) => [scryfallId, name])
    );
    return {
      kind: answer.kind,
      // A basic land goes by its name.
      names: answer.items.map((item) => nameOf.get(item) ?? item),
    };
  } catch (error) {
    logger.error("Proposal not added", "addCompletion", error);
    const kind = applyFailureOf(error);
    return kind === "unsure" ? { kind, snapshotName } : { kind };
  }
}

/** What an apply that threw means for the player; see {@link AddCompletionOutcome}. */
export function applyFailureOf(
  error: unknown
): "deckChanged" | "signedOut" | "unsure" | "failed" {
  if (isStaleDeckRefusal(error)) return "deckChanged";
  if (isSignedOutRefusal(error)) return "signedOut";
  return mayHaveBeenSaved(error) ? "unsure" : "failed";
}
