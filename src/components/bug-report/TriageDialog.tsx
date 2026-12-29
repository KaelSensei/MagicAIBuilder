"use client";
/**
 * The state of a problem report and the answer its sender reads, for a
 * moderator to change (I-52 slice 5). It shows the words the sender will read.
 *
 * @module components/bug-report/TriageDialog
 */
import { useId, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import {
  fieldShellClassName,
  textAreaShellClassName,
} from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  BUG_REPORT_STATUSES,
  isBugReportStatus,
  MAX_ANSWER_LENGTH,
} from "@/lib/bug-report/triage";
import { TriageDialogFooter } from "./TriageDialogFooter";
import { useSaveTriage, type ReportDialogProps } from "./use-save-triage";

/** Open for as long as it is mounted. */
export function TriageDialog(props: ReportDialogProps) {
  const t = useTranslations("problemReport.triage");
  return (
    <Modal
      open
      onClose={props.onClose}
      onClosed={props.onClosed}
      title={t("title", { reference: props.report.reference })}
      maxWidth="max-w-md"
      className={MODAL_PHONE_SHEET}
    >
      <TriageForm {...props} />
    </Modal>
  );
}

function TriageForm({ report, onClose, onSaved }: ReportDialogProps) {
  const t = useTranslations("problemReport.triage");
  const [status, setStatus] = useState(report.status);
  const [answer, setAnswer] = useState(report.answer ?? "");
  const { saving, refusal, save } = useSaveTriage({ report, onSaved });

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    void save({ status, answer: answer.trim() || null });
  };

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <StatusField
        value={status}
        isRead={report.fromAccount}
        onChange={setStatus}
      />
      {report.fromAccount ? (
        <AnswerField value={answer} onChange={setAnswer} />
      ) : (
        <p className="text-sm text-[var(--text-secondary)]">{t("anonymous")}</p>
      )}
      <TriageDialogFooter
        saving={saving}
        refusal={refusal}
        onCancel={onClose}
      />
    </form>
  );
}

function StatusField({
  value,
  isRead,
  onChange,
}: {
  readonly value: (typeof BUG_REPORT_STATUSES)[number];
  /** Whether the sender can read it. */
  readonly isRead: boolean;
  readonly onChange: (status: (typeof BUG_REPORT_STATUSES)[number]) => void;
}) {
  const t = useTranslations("problemReport");
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--text-primary)]"
      >
        {t("triage.status")}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          if (isBugReportStatus(event.target.value))
            onChange(event.target.value);
        }}
        aria-describedby={isRead ? `${id}-read` : undefined}
        className={cn(
          fieldShellClassName,
          "w-full px-3 py-2 max-sm:text-base",
          TOUCH_MIN_HEIGHT
        )}
      >
        {BUG_REPORT_STATUSES.map((status) => (
          <option key={status} value={status}>
            {t(`status.${status}.name`)}
          </option>
        ))}
      </select>
      {isRead ? (
        <p id={`${id}-read`} className="text-xs text-[var(--text-secondary)]">
          {t("triage.senderReads", { meaning: t(`status.${value}.meaning`) })}
        </p>
      ) : null}
    </div>
  );
}

function AnswerField({
  value,
  onChange,
}: {
  readonly value: string;
  readonly onChange: (answer: string) => void;
}) {
  const t = useTranslations("problemReport.triage");
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[var(--text-primary)]"
      >
        {t("answer")}
      </label>
      <textarea
        id={id}
        rows={5}
        maxLength={MAX_ANSWER_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-describedby={`${id}-hint`}
        className={cn(textAreaShellClassName, "max-sm:text-base")}
      />
      <p id={`${id}-hint`} className="text-xs text-[var(--text-secondary)]">
        {t("answerHint", { max: MAX_ANSWER_LENGTH })}
      </p>
    </div>
  );
}
