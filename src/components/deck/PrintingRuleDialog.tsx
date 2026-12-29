"use client";
/**
 * The dialog that applies the player's printing rule to a deck (I-57 slice 9, requirement 4).
 *
 * Deck building (ui), loaded on demand by `PrintingRuleDialogSlot`. It holds one step at a time: the
 * review, or what the write did with its undo. A guest is told what a rule is and how to have one,
 * without a request.
 *
 * @module deck/PrintingRuleDialog
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import {
  useLastPrintingRule,
  usePrintingReview,
  type ApplyOutcome,
  type UndoneOutcome,
} from "@/hooks/usePrintingReview";
import { authPageHref } from "@/lib/auth/callback-url";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { PrintingReviewFailure } from "./PrintingReviewFailure";
import { PrintingReviewForm } from "./PrintingReviewForm";
import { PrintingRuleApplied, PrintingRuleLast } from "./PrintingRuleApplied";

interface PrintingRuleDialogProps {
  readonly deckId: string;
  readonly onClose: () => void;
}

/** Open for as long as it is mounted. */
export function PrintingRuleDialog({
  deckId,
  onClose,
}: PrintingRuleDialogProps) {
  const t = useTranslations("deck.printingRule");
  return (
    <Modal
      open
      onClose={onClose}
      title={t("title")}
      maxWidth="max-w-3xl"
      className={MODAL_PHONE_SHEET}
    >
      <div className="px-5 pt-4 text-sm text-[var(--text-secondary)]">
        {isGuestDeckId(deckId) ? (
          <GuestWords />
        ) : (
          <ReviewSteps deckId={deckId} />
        )}
      </div>
    </Modal>
  );
}

/** What a rule is, and the way to an account. */
function GuestWords() {
  const t = useTranslations("deck.printingRule");
  const tAccount = useTranslations("deck.ai.account");
  const callbackUrl = useCallbackToThisPage();
  return (
    <div className="space-y-4 pb-5">
      <p>{t("guest")}</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={authPageHref("/auth/signup", callbackUrl)}>
          {tAccount("signUp")}
        </ButtonLink>
        <ButtonLink
          variant="secondary"
          href={authPageHref("/auth/signin", callbackUrl)}
        >
          {tAccount("signIn")}
        </ButtonLink>
      </div>
    </div>
  );
}

function ReviewSteps({ deckId }: { readonly deckId: string }) {
  const t = useTranslations("deck.printingRule");
  const { review, apply } = usePrintingReview(deckId);
  const [news, setNews] = useState<string | null>(null);
  const newsLine = useRef<HTMLOutputElement>(null);

  /** Starts over on the deck as it is now, keeping the focus on what happened. */
  const reviewAgain = (why: string | null) => {
    setNews(why);
    newsLine.current?.focus();
    apply.reset();
    void review.refetch();
  };
  const onUndone = (outcome: UndoneOutcome) =>
    reviewAgain(
      outcome.kind === "unsure"
        ? t("undo.unsure")
        : t("undo.done", {
            count: outcome.keptNames.length,
            names: outcome.keptNames.join(", "),
          })
    );
  const onApplied = (outcome: ApplyOutcome) => {
    if (outcome.kind === "applied") newsLine.current?.focus();
    if (outcome.kind === "unsure") {
      reviewAgain(t("errors.unsure", { name: outcome.snapshotName }));
    }
  };

  // A failed second look keeps the first answer, which no longer counts.
  const ready =
    review.error === null && review.data?.kind === "ready" ? review.data : null;
  const applied = apply.data?.kind === "applied" ? apply.data.changeSet : null;
  return (
    <div>
      {/* Always there, even empty: it takes the focus of a button that leaves. */}
      <output
        ref={newsLine}
        tabIndex={-1}
        className="mb-4 block font-medium text-[var(--text-primary)] outline-none empty:mb-0"
      >
        {applied ? t("applied", { count: applied.lines.length }) : news}
      </output>
      {applied ? (
        <PrintingRuleApplied
          deckId={deckId}
          changeSet={applied}
          onUndone={onUndone}
        />
      ) : (
        <div className="space-y-4">
          <LastTime deckId={deckId} onUndone={onUndone} />
          {review.isFetching && (
            <output className="block pb-5">{t("loading")}</output>
          )}
          {!review.isFetching && ready && (
            <PrintingReviewForm
              key={ready.deckVersion}
              review={ready}
              isDeckRule={ready.isDeckRule}
              isApplying={apply.isPending}
              outcome={apply.data}
              onApply={(printings) => {
                setNews(null);
                apply.mutate(printings, { onSuccess: onApplied });
              }}
              onReviewAgain={() => reviewAgain(null)}
            />
          )}
          {!review.isFetching && !ready && (
            <NoReview
              error={review.error}
              hasRule={review.data?.kind !== "noRule"}
              onRetry={() => void review.refetch()}
            />
          )}
        </div>
      )}
    </div>
  );
}

function LastTime({
  deckId,
  onUndone,
}: {
  readonly deckId: string;
  readonly onUndone: (outcome: UndoneOutcome) => void;
}) {
  const last = useLastPrintingRule(deckId);
  return (
    last && (
      <PrintingRuleLast deckId={deckId} changeSet={last} onUndone={onUndone} />
    )
  );
}

/** The way to a rule, or why there is no answer. */
function NoReview({
  error,
  hasRule,
  onRetry,
}: {
  readonly error: unknown;
  readonly hasRule: boolean;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("deck.printingRule");
  if (error || hasRule) {
    return <PrintingReviewFailure error={error} onRetry={onRetry} />;
  }
  return (
    <div className="space-y-4 pb-5">
      <p>{t("noRule")}</p>
      <ButtonLink href="/settings/printings">{t("chooseRule")}</ButtonLink>
    </div>
  );
}
