"use client";
/**
 * Applying the player's printing rule to the deck open in the builder: the review, the write, and
 * the way back (I-57 slice 9, requirements 4.1 to 4.4).
 *
 * Deck building (client). A write that may have changed the deck is followed by a read of it, so the
 * builder never keeps an older deck than the stored one. Not responsible for: the words, or which
 * lines are checked.
 *
 * @module hooks/usePrintingReview
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  newestChangeSetKey,
  readNewestChangeSet,
  revertChangeSet,
} from "@/lib/db/change-set-api";
import {
  DeckApiError,
  isSignedOutRefusal,
  isStaleDeckRefusal,
  mayHaveBeenSaved,
} from "@/lib/db/deck-api-answer";
import {
  applyPrintingRule,
  reviewPrintingRule,
  type PrintingsToApply,
} from "@/lib/db/printing-review-api";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import type { RevertPreview } from "@/lib/deck/change-set/change-set-use-cases";
import { useDeckStore } from "@/lib/deck/store";
import { logger } from "@/lib/logger";

const TOO_MANY_REQUESTS = 429;
const NOT_FOUND = 404;

/** Why the server gave no answer: the key of the sentence that says it. */
export type ReviewFailure = "signedOut" | "tooMany" | "failed";

/** Reads a failure of any of the routes. */
export function reviewFailureOf(error: unknown): ReviewFailure {
  if (isSignedOutRefusal(error)) return "signedOut";
  return error instanceof DeckApiError && error.status === TOO_MANY_REQUESTS
    ? "tooMany"
    : "failed";
}

/**
 * How a write ended.
 *
 * - `applied`: the checked rows have their new printing;
 * - `deckChanged`, `refused`, `noData` and the failures: nothing was written;
 * - `unsure`: no clear answer came back, so the rows may have changed.
 */
export type ApplyOutcome =
  | { readonly kind: "applied"; readonly changeSet: ChangeSetAnswer }
  | { readonly kind: "refused" | "noData"; readonly items: readonly string[] }
  | { readonly kind: "deckChanged" | ReviewFailure }
  | { readonly kind: "unsure"; readonly snapshotName: string };

/** Shows the stored deck, unless the player has opened another one meanwhile. */
async function readDeckAgain(deckId: string): Promise<void> {
  const { activeDeckId, reloadActiveDeck, reloadDeckOnNextOpen } =
    useDeckStore.getState();
  if (activeDeckId === deckId) await reloadActiveDeck();
  else reloadDeckOnNextOpen(deckId);
}

/** Writes the checked lines, then shows the deck with one entry on its undo stack. Never rejects. */
async function applyToDeck(
  deckId: string,
  printings: PrintingsToApply
): Promise<ApplyOutcome> {
  try {
    const outcome = await applyPrintingRule(deckId, printings);
    if (outcome.kind === "applied") {
      await readDeckAgain(deckId);
      const changeSetId = outcome.changeSet.id;
      useDeckStore.setState(({ undoStack }) => ({
        undoStack: [...undoStack, { type: "CHANGE_SET", deckId, changeSetId }],
      }));
    }
    return outcome;
  } catch (error) {
    logger.error("Printing rule not applied", "applyToDeck", error);
    if (isStaleDeckRefusal(error)) {
      await readDeckAgain(deckId);
      return { kind: "deckChanged" };
    }
    if (!mayHaveBeenSaved(error)) return { kind: reviewFailureOf(error) };
    await readDeckAgain(deckId);
    return { kind: "unsure", snapshotName: printings.snapshotName };
  }
}

/**
 * The review of one deck, asked once per opening of the dialog: an answer may cost Scryfall
 * searches, so only the player asks for another.
 */
export function usePrintingReview(deckId: string) {
  const queryClient = useQueryClient();
  const review = useQuery({
    queryKey: ["printing-review", deckId],
    queryFn: () => reviewPrintingRule(deckId),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const apply = useMutation({
    mutationFn: (printings: PrintingsToApply) => applyToDeck(deckId, printings),
    // The change set of an earlier visit is no longer the deck's last one.
    onSuccess: ({ kind }) => {
      if (kind === "applied")
        queryClient.setQueryData(newestChangeSetKey(deckId), null);
    },
  });
  return { review, apply };
}

/** The last time the rule was applied to the deck, when it can still be taken back; null otherwise. */
export function useLastPrintingRule(deckId: string): ChangeSetAnswer | null {
  const { data } = useQuery({
    queryKey: newestChangeSetKey(deckId),
    queryFn: () => readNewestChangeSet(deckId),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return data?.changeSet.kind === "printingRule" ? data.changeSet : null;
}

/** Why an undo did nothing, or may have done something: the key of its sentence. */
export type UndoFailure = "gone" | "signedOut" | "failed";

/** An undo as the dialog shows it. */
export interface PrintingUndo {
  readonly isPending: boolean;
  /** What it would do to a deck changed since; null while the server has not said so. */
  readonly preview: RevertPreview | null;
  readonly failure: UndoFailure | null;
  /** Undoes, or accepts the preview once there is one. */
  readonly undo: (changeSet: Pick<ChangeSetAnswer, "id" | "version">) => void;
}

/** How an undo ended when the review no longer fits the deck. */
export type UndoneOutcome =
  | { readonly kind: "undone"; readonly keptNames: readonly string[] }
  | { readonly kind: "unsure" };

/**
 * Takes the rule's change back. On a deck changed since, the first press writes nothing and brings
 * the preview; the next one accepts it.
 *
 * @param onUndone - the deck was read again, with or without the change
 */
export function usePrintingUndo(
  deckId: string,
  onUndone: (outcome: UndoneOutcome) => void
): PrintingUndo {
  const queryClient = useQueryClient();
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: async ({
      id,
      version,
    }: {
      readonly id: string;
      readonly version: number;
    }) => {
      const answer = await revertChangeSet(deckId, id, version);
      if (answer.kind === "reverted") await readDeckAgain(deckId);
      return answer;
    },
    onSuccess: (answer) => {
      if (answer.kind === "changed") return;
      queryClient.setQueryData(newestChangeSetKey(deckId), null);
      onUndone({
        kind: "undone",
        keptNames: answer.kept.map(({ name }) => name),
      });
    },
    onError: async (failure) => {
      logger.error("Printing rule not undone", "usePrintingUndo", failure);
      if (!mayHaveBeenSaved(failure)) return;
      await readDeckAgain(deckId);
      onUndone({ kind: "unsure" });
    },
  });
  const preview = data?.kind === "changed" ? data.preview : null;
  return {
    isPending,
    preview,
    failure: error === null ? null : undoFailureOf(error),
    undo: ({ id, version }) =>
      mutate({ id, version: preview?.version ?? version }),
  };
}

function undoFailureOf(error: unknown): UndoFailure {
  if (isSignedOutRefusal(error)) return "signedOut";
  return error instanceof DeckApiError && error.status === NOT_FOUND
    ? "gone"
    : "failed";
}
