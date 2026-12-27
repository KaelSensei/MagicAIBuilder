"use client";
/**
 * After a swap: where the deck as it was is kept, and the button that takes the swap back (I-76
 * requirement 8.2).
 *
 * Deck building (ui).
 *
 * @module deck/SwapDone
 */
import { useTranslations } from "next-intl";
import { useChangeSetUndo } from "@/hooks/useChangeSetUndo";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import { ChangeSetUndoWords } from "./ChangeSetUndoWords";
import { CompletionWriteButton } from "./CompletionWriteButton";

interface SwapDoneProps {
  readonly deckId: string;
  readonly changeSet: ChangeSetAnswer;
  /** The swap is out, or may be; `news` says which. */
  readonly onUndone: (news: string) => void;
  /** An undo was answered, or its answer was lost. */
  readonly onSettled: () => void;
}

/** One press undoes a swap the deck has not changed since; otherwise the second press does. */
export function SwapDone({
  deckId,
  changeSet,
  onUndone,
  onSettled,
}: SwapDoneProps) {
  const t = useTranslations("deck.substitute");
  const undo = useChangeSetUndo(deckId, onUndone, onSettled);
  const { snapshotName } = changeSet;
  return (
    <div className="space-y-3">
      {snapshotName !== null && <p>{t("saved", { version: snapshotName })}</p>}
      {undo.step !== "over" && (
        <CompletionWriteButton
          deckId={deckId}
          onPress={() => undo.undo(changeSet)}
        >
          {t(undo.step)}
        </CompletionWriteButton>
      )}
      <output className="block">{undo.isPending && t("undoing")}</output>
      <ChangeSetUndoWords undo={undo} snapshotName={snapshotName} />
    </div>
  );
}
