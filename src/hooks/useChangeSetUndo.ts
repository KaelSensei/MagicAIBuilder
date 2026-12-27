"use client";
/**
 * Taking a reviewed change set back, from the completion page or a deck row (I-76 requirement 8.2).
 *
 * Deck building (client). One press undoes it on a deck that has not changed since. Otherwise the
 * server writes nothing and says what an undo would do now; the next press accepts that. Used right
 * after an add and for the last add of an earlier visit.
 *
 * @module hooks/useChangeSetUndo
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCompletionWriteTurn } from "@/hooks/useCompletionWrites";
import { revertChangeSet } from "@/lib/db/change-set-api";
import {
  DeckApiError,
  isSignedOutRefusal,
  mayHaveBeenSaved,
} from "@/lib/db/deck-api-answer";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import type { RevertPreview } from "@/lib/deck/change-set/change-set-use-cases";
import { useDeckStore } from "@/lib/deck/store";

/** The change set to take back, and the deck version the player saw it on. */
type Undoable = Pick<ChangeSetAnswer, "id" | "version">;

/** One press: `isAccepted` once the player has read what the undo does to the deck changed since. */
interface UndoPress extends Undoable {
  readonly isAccepted: boolean;
}

/** Why the server did not undo: the key of the sentence that says it. */
export type UndoRefusal = "undoGone" | "undoSignedOut" | "undoFailed";

/** An undo as its button and its words see it. */
export interface ChangeSetUndo {
  /**
   * What the next press does: undo, accept the preview, or nothing more here (`over`), because
   * nothing is left to take back.
   */
  readonly step: "undo" | "confirm" | "over";
  readonly isPending: boolean;
  /** What an undo would do to the deck changed since; null while it has not been asked. */
  readonly preview: RevertPreview | null;
  readonly refusal: UndoRefusal | null;
  readonly undo: (changeSet: Undoable) => void;
}

const refusalOf = (error: unknown): UndoRefusal => {
  if (isSignedOutRefusal(error)) return "undoSignedOut";
  return error instanceof DeckApiError && error.status === 404
    ? "undoGone"
    : "undoFailed";
};

/**
 * @param deckId - the deck changed
 * @param onUndone - the deck was read as changed: the proposal on screen no longer fits it. `news`
 *   says what happened.
 * @param onSettled - the deck may have changed on the server, so who holds it must read it again; by
 *   default the builder does on its next open. Give another one while the deck is open there.
 */
export function useChangeSetUndo(
  deckId: string,
  onUndone: (news: string) => void,
  onSettled?: () => void
): ChangeSetUndo {
  const t = useTranslations("deck.completion.all");
  const { mutationKey } = useCompletionWriteTurn(deckId);
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const { mutate, data, error, isPending } = useMutation({
    mutationKey,
    mutationFn: ({ id, version }: UndoPress) =>
      revertChangeSet(deckId, id, version),
    onSuccess: (answer, { isAccepted }) => {
      if (answer.kind === "changed") return;
      if (answer.kept.length > 0) {
        const names = answer.kept.map(({ name }) => name).join(", ");
        return onUndone(t("undonePart", { names }));
      }
      onUndone(t(isAccepted ? "undoneCards" : "undone"));
    },
    onError: (failure) => {
      // The cards may be out already.
      if (mayHaveBeenSaved(failure)) onUndone(t("unsureUndone"));
    },
    // The builder may hold this deck, and a write whose answer was lost may still have landed.
    onSettled: () => (onSettled ? onSettled() : reloadDeck(deckId)),
  });
  const preview = data?.kind === "changed" ? data.preview : null;
  const refusal = error === null ? null : refusalOf(error);
  return {
    step: stepOf(preview, refusal),
    isPending,
    preview,
    refusal,
    undo: ({ id, version }) =>
      mutate({
        id,
        version: preview?.version ?? version,
        isAccepted: preview !== null,
      }),
  };
}

function stepOf(
  preview: RevertPreview | null,
  refusal: UndoRefusal | null
): ChangeSetUndo["step"] {
  if (refusal === "undoGone") return "over";
  if (preview === null) return "undo";
  return preview.moves.length === 0 ? "over" : "confirm";
}
