"use client";
/**
 * The reviewed printings, each with its checkbox, and the button that writes the checked ones (I-57
 * requirements 4.1 to 4.3).
 *
 * Deck building (ui). Everything the rule left alone is named under the list. The total and the
 * button stay in sight while the list scrolls.
 *
 * @module deck/PrintingReviewForm
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { DIALOG_FOOTER } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { cn } from "@/components/ui/utils";
import type { ApplyOutcome } from "@/hooks/usePrintingReview";
import type { PrintingsToApply } from "@/lib/db/printing-review-api";
import {
  startsChecked,
  type PrintingReview,
} from "@/lib/deck/printing-review-answer";
import { utcMinute } from "@/lib/deck/utc-minute";
import { LeftAlone, Totals, UnpricedCards } from "./PrintingReviewNotes";
import { PrintingReviewRow } from "./PrintingReviewRow";

interface PrintingReviewFormProps {
  readonly review: PrintingReview;
  /** True when the deck follows a rule of its own. */
  readonly isDeckRule: boolean;
  readonly isApplying: boolean;
  /** How the last press ended; undefined before the first one. */
  readonly outcome: ApplyOutcome | undefined;
  readonly onApply: (printings: PrintingsToApply) => void;
  readonly onReviewAgain: () => void;
}

/** The lines checked now. A new review starts from the reasons again. */
function useCheckedLines({ lines }: PrintingReview) {
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        lines
          .filter(({ current }) => startsChecked(current.source))
          .map(({ cardId }) => cardId)
      )
  );
  return {
    checkedIds,
    toggle: (cardId: string) =>
      setCheckedIds((ids) => {
        const next = new Set(ids);
        if (!next.delete(cardId)) next.add(cardId);
        return next;
      }),
    checkAll: () => setCheckedIds(new Set(lines.map(({ cardId }) => cardId))),
    uncheckAll: () => setCheckedIds(new Set()),
  };
}

/** The words above the list, the list, what is left alone, then the total and the button. */
export function PrintingReviewForm({
  review,
  isDeckRule,
  isApplying,
  outcome,
  onApply,
  onReviewAgain,
}: PrintingReviewFormProps) {
  const t = useTranslations("deck.printingRule");
  const { lines, deckVersion } = review;
  const { checkedIds, toggle, checkAll, uncheckAll } = useCheckedLines(review);

  if (lines.length === 0) {
    return (
      <div className="space-y-4 pb-5">
        <p>{t("nothing")}</p>
        <LeftAlone review={review} onReviewAgain={onReviewAgain} />
      </div>
    );
  }
  const apply = () =>
    onApply({
      expectedVersion: deckVersion,
      snapshotName: t("snapshotName", { time: utcMinute(new Date()) }),
      lines: lines
        .filter(({ cardId }) => checkedIds.has(cardId))
        .map(({ cardId, proposed: { scryfallId } }) => ({
          cardId,
          scryfallId,
        })),
    });
  return (
    <>
      <div className="space-y-2">
        <p>{t("intro")}</p>
        {isDeckRule && <p>{t("deckRule")}</p>}
        {lines.some(({ current }) => current.source === "legacy") && (
          <p>{t("legacyNote")}</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={checkAll}>
          {t("checkAll")}
        </Button>
        <Button variant="secondary" onClick={uncheckAll}>
          {t("uncheckAll")}
        </Button>
      </div>
      <ul className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
        {lines.map((line) => (
          <PrintingReviewRow
            key={line.cardId}
            line={line}
            isChecked={checkedIds.has(line.cardId)}
            onToggle={() => toggle(line.cardId)}
          />
        ))}
      </ul>
      <LeftAlone review={review} onReviewAgain={onReviewAgain} />
      <UnpricedCards review={review} checkedIds={checkedIds} />
      <div
        className={cn(
          DIALOG_FOOTER,
          "-mx-5 space-y-2 border-t border-[var(--line)] px-5 py-3"
        )}
      >
        {outcome && <Refusal outcome={outcome} onReviewAgain={onReviewAgain} />}
        <Totals review={review} checkedIds={checkedIds} />
        <ApplyButton
          count={checkedIds.size}
          isApplying={isApplying}
          onPress={apply}
        />
      </div>
    </>
  );
}

function ApplyButton({
  count,
  isApplying,
  onPress,
}: {
  readonly count: number;
  readonly isApplying: boolean;
  readonly onPress: () => void;
}) {
  const t = useTranslations("deck.printingRule");
  const isOff = isApplying || count === 0;
  return (
    // Not `disabled`, which would drop the keyboard focus while the write runs.
    <Button
      aria-disabled={isOff}
      className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      onClick={() => {
        if (!isOff) onPress();
      }}
    >
      {isApplying ? t("applying") : t("apply", { count })}
    </Button>
  );
}

/** Why nothing was written. */
function Refusal({
  outcome,
  onReviewAgain,
}: {
  readonly outcome: ApplyOutcome;
  readonly onReviewAgain: () => void;
}) {
  const t = useTranslations("deck.printingRule");
  if (outcome.kind === "applied" || outcome.kind === "unsure") return null;
  const names = "items" in outcome ? outcome.items.join(", ") : "";
  const isOutdated =
    outcome.kind === "deckChanged" || outcome.kind === "refused";
  return (
    <div className="space-y-2 break-words">
      <ErrorLine className="text-sm">
        {t(`errors.${outcome.kind}`, { names })}
      </ErrorLine>
      {isOutdated && (
        <Button variant="secondary" onClick={onReviewAgain}>
          {t("lookAgain")}
        </Button>
      )}
    </div>
  );
}
