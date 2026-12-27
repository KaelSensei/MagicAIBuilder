"use client";
/**
 * What the player's printing rule changed in a deck, and the button that takes it back (I-57
 * requirement 4.4): right after the write, or at a later opening of the dialog.
 *
 * Deck building (ui). On a deck changed since, the first press writes nothing and says what an undo
 * would do; the next one accepts it.
 *
 * @module deck/PrintingRuleApplied
 */
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import {
  usePrintingUndo,
  type PrintingUndo,
  type UndoneOutcome,
} from "@/hooks/usePrintingReview";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";

interface PrintingRuleAppliedProps {
  readonly deckId: string;
  readonly changeSet: ChangeSetAnswer;
  readonly onUndone: (outcome: UndoneOutcome) => void;
}

/** The change just made: the version saved before it, and its undo. */
export function PrintingRuleApplied({
  deckId,
  changeSet,
  onUndone,
}: PrintingRuleAppliedProps) {
  const t = useTranslations("deck.printingRule");
  const undo = usePrintingUndo(deckId, onUndone);
  return (
    <div className="space-y-4 pb-5">
      {changeSet.snapshotName !== null && (
        <p>{t("undo.note", { name: changeSet.snapshotName })}</p>
      )}
      <UndoStep undo={undo} changeSet={changeSet} />
    </div>
  );
}

/** The change of an earlier visit. */
export function PrintingRuleLast({
  deckId,
  changeSet,
  onUndone,
}: PrintingRuleAppliedProps) {
  const t = useTranslations("deck.printingRule");
  const format = useFormatter();
  const undo = usePrintingUndo(deckId, onUndone);
  return (
    <div className="space-y-2 rounded-[var(--radius-card)] border border-[var(--line)] p-3">
      <p>
        {t("last", {
          date: format.dateTime(new Date(changeSet.appliedAt), {
            dateStyle: "medium",
            timeStyle: "short",
          }),
          count: changeSet.lines.length,
        })}
      </p>
      <UndoStep undo={undo} changeSet={changeSet} />
    </div>
  );
}

/** What the next press does, and why the last one did nothing. */
function UndoStep({
  undo: { isPending, preview, failure, undo },
  changeSet,
}: {
  readonly undo: PrintingUndo;
  readonly changeSet: ChangeSetAnswer;
}) {
  const t = useTranslations("deck.printingRule.undo");
  const isOver = failure === "gone" || preview?.moves.length === 0;
  const kept = (preview?.kept ?? []).map(({ name }) => name);
  const nextPress = preview ? "confirm" : "button";
  return (
    <>
      {preview && (
        <div role="alert" className="space-y-1 break-words">
          <p>{t("changed", { count: preview.moves.length })}</p>
          {kept.length > 0 && <p>{t("kept", { names: kept.join(", ") })}</p>}
        </div>
      )}
      {failure && (
        <ErrorLine className="text-sm">{t(`errors.${failure}`)}</ErrorLine>
      )}
      {!isOver && (
        // Not `disabled`, which would drop the keyboard focus while the write runs.
        <Button
          variant="secondary"
          aria-disabled={isPending}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={({ detail }) => {
            // The second click of a double click may land once the button means another thing.
            if (!isPending && detail < 2) undo(changeSet);
          }}
        >
          {t(isPending ? "pending" : nextPress)}
        </Button>
      )}
    </>
  );
}
