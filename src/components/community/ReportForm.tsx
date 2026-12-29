"use client";
/**
 * The form of a report: a reason that says whether the item breaks the law or
 * the site's rules, an explanation and the good-faith statement, all required
 * (I-38 requirements 2.2 and 2.3).
 *
 * Community context (ui). The browser itself holds back a form with an empty
 * field and says which; only an explanation made of spaces is checked here. A
 * report that was refused keeps everything the sender wrote.
 *
 * @module components/community/ReportForm
 */
import { useId, useState, type ReactNode, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { AccountRequired } from "@/components/deck/DeckActionRefusal";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { sendReport } from "@/lib/community/reports/report-client";
import {
  isReportReason,
  MAX_EXPLANATION_LENGTH,
  RULES_REASONS,
  type ReportReason,
  type ReportReceipt,
  type ReportTarget,
} from "@/lib/community/reports/report-contract";
import {
  reportFailureOf,
  type ReportFailure,
} from "@/lib/community/reports/report-failure";

const FIELD_CLASS =
  "mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-base text-[var(--text-primary)] sm:text-sm";

interface ReportFormProps {
  readonly target: ReportTarget;
  readonly onSent: (receipt: ReportReceipt) => void;
}

/** Why the report was not sent: a refusal, or an explanation of spaces only. */
type Refusal = ReportFailure | "blank";

/** The refusal in words, read out at once. */
function RefusalLine({ refusal }: { readonly refusal: Refusal }): ReactNode {
  const t = useTranslations("deck.report");
  const tError = useTranslations("common.error");
  if (refusal === "signed-out") {
    return <AccountRequired message={t("accountRequired")} />;
  }
  const words = {
    blank: t("explanationMissing"),
    own: t("own"),
    missing: t("missing"),
    "rate-limited": tError("tooManyRequests"),
    failed: t("failed"),
  } satisfies Record<Exclude<Refusal, "signed-out">, string>;
  return (
    <p role="alert" className="text-sm text-[var(--tone-danger)]">
      {words[refusal]}
    </p>
  );
}

/** The two kinds of reason: against the law, or against the site's rules. */
function ReasonField({
  reason,
  onChoose,
}: {
  readonly reason: ReportReason | null;
  readonly onChoose: (reason: ReportReason) => void;
}) {
  const t = useTranslations("deck.report");
  return (
    <label className="block text-sm text-[var(--text-secondary)]">
      {t("reason")}
      <select
        required
        value={reason ?? ""}
        onChange={(event) => {
          if (isReportReason(event.target.value)) onChoose(event.target.value);
        }}
        className={`${FIELD_CLASS} ${TOUCH_MIN_HEIGHT}`}
      >
        <option value="" disabled>
          {t("chooseReason")}
        </option>
        <optgroup label={t("categories.illegal")}>
          <option value="illegal_content">
            {t("reasons.illegal_content")}
          </option>
        </optgroup>
        <optgroup label={t("categories.rules")}>
          {RULES_REASONS.map((value) => (
            <option key={value} value={value}>
              {t(`reasons.${value}`)}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

/** The form, for a signed-in player. */
export function ReportForm({ target, onSent }: ReportFormProps) {
  const t = useTranslations("deck.report");
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [explanation, setExplanation] = useState("");
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const explanationId = useId();

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (reason === null || sending) return;
    const written = explanation.trim();
    setRefusal(written === "" ? "blank" : null);
    if (written === "") return;

    setSending(true);
    try {
      onSent(
        await sendReport({
          target,
          reason,
          explanation: written,
          goodFaith: true,
        })
      );
    } catch (error) {
      setRefusal(reportFailureOf(error));
      setSending(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
      <ReasonField reason={reason} onChoose={setReason} />
      <div>
        <label
          htmlFor={explanationId}
          className="block text-sm text-[var(--text-secondary)]"
        >
          {t("explanation")}
        </label>
        <textarea
          id={explanationId}
          required
          rows={4}
          maxLength={MAX_EXPLANATION_LENGTH}
          value={explanation}
          onChange={(event) => setExplanation(event.target.value)}
          aria-describedby={`${explanationId}-hint`}
          className={FIELD_CLASS}
        />
        <p
          id={`${explanationId}-hint`}
          className="mt-1 text-xs text-[var(--text-secondary)]"
        >
          {t("explanationHint")}
        </p>
      </div>
      <label
        className={`flex items-center gap-2.5 text-sm text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
      >
        <input
          type="checkbox"
          required
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span>{t("goodFaith")}</span>
      </label>
      {refusal === null ? null : <RefusalLine refusal={refusal} />}
      <Button type="submit" disabled={sending} className="w-full">
        {sending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
