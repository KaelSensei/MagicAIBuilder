"use client";
/**
 * A public GitHub issue for a problem report (I-52 requirement 3.7): the
 * moderator writes a title and a summary, creates the issue on GitHub's own
 * page, then pastes its address back.
 *
 * The project is public, so the dialog says so first, starts empty and passes
 * only what is typed here. Nothing of the report is read but its reference, in
 * the title of the window, and its present issue.
 *
 * @module components/bug-report/IssueDialog
 */
import { useId, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input, textAreaShellClassName } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { cn } from "@/components/ui/utils";
import {
  issueAddress,
  issueNumberOf,
  MAX_ISSUE_TITLE_LENGTH,
  newIssueAddress,
} from "@/lib/bug-report/github-issue";
import { TriageDialogFooter } from "./TriageDialogFooter";
import { useSaveTriage, type ReportDialogProps } from "./use-save-triage";

const LABEL_CLASS = "block text-sm font-medium text-[var(--text-primary)]";
const HINT_CLASS = "text-xs text-[var(--text-secondary)]";
/** The number of the address shown as an example. */
const EXAMPLE_ISSUE = 123;

/** Open for as long as it is mounted. */
export function IssueDialog(props: ReportDialogProps) {
  const t = useTranslations("problemReport.promote");
  return (
    <Modal
      open
      onClose={props.onClose}
      onClosed={props.onClosed}
      title={t("title", { reference: props.report.reference })}
      maxWidth="max-w-lg"
      className={MODAL_PHONE_SHEET}
    >
      <div className="space-y-5 p-5">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {t("public")}
        </p>
        <IssueDraftFields />
        <IssueAddressForm {...props} />
      </div>
    </Modal>
  );
}

/** The title and the summary, and GitHub's form filled with them. */
function IssueDraftFields() {
  const t = useTranslations("problemReport.promote");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor={`${id}-title`} className={LABEL_CLASS}>
          {t("issueTitle")}
        </label>
        <Input
          id={`${id}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={MAX_ISSUE_TITLE_LENGTH}
          autoComplete="off"
          className="w-full max-sm:text-base"
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor={`${id}-summary`} className={LABEL_CLASS}>
          {t("summary")}
        </label>
        <textarea
          id={`${id}-summary`}
          rows={5}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          className={cn(textAreaShellClassName, "max-sm:text-base")}
        />
      </div>
      <OpenIssueForm title={title.trim()} summary={summary.trim()} />
    </div>
  );
}

/** The link to GitHub, or what it still needs. */
function OpenIssueForm(draft: {
  readonly title: string;
  readonly summary: string;
}) {
  const t = useTranslations("problemReport.promote");
  if (draft.title === "" || draft.summary === "") {
    return <p className={HINT_CLASS}>{t("incomplete")}</p>;
  }
  const address = newIssueAddress(draft);
  if (address === null) {
    return <ErrorLine className="text-sm">{t("tooLong")}</ErrorLine>;
  }
  return (
    <OutboundLink
      href={address}
      className={buttonVariants({ variant: "secondary" })}
    >
      {t("open")} {t("opens")}
    </OutboundLink>
  );
}

/** The address of the issue once it exists; empty for none. */
function IssueAddressForm({ report, onClose, onSaved }: ReportDialogProps) {
  const t = useTranslations("problemReport.promote");
  const [address, setAddress] = useState(
    report.issueNumber === null ? "" : issueAddress(report.issueNumber)
  );
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { saving, refusal, save } = useSaveTriage({ report, onSaved });
  const id = useId();

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    const issueNumber = issueNumberOf(address);
    if (issueNumber === null && address.trim() !== "") {
      setInvalid(true);
      inputRef.current?.focus();
      return;
    }
    void save({ issueNumber });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-4 border-t border-[var(--line)] pt-4"
    >
      <p className="text-sm text-[var(--text-secondary)]">{t("next")}</p>
      <div className="space-y-1.5">
        <label htmlFor={id} className={LABEL_CLASS}>
          {t("address")}
        </label>
        <Input
          id={id}
          ref={inputRef}
          type="url"
          inputMode="url"
          value={address}
          onChange={(event) => {
            setInvalid(false);
            setAddress(event.target.value);
          }}
          autoComplete="off"
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-hint ${id}-error` : `${id}-hint`}
          className="w-full max-sm:text-base"
        />
        <p id={`${id}-hint`} className={HINT_CLASS}>
          {t("addressHint")}
        </p>
        {invalid ? (
          <ErrorLine id={`${id}-error`} className="text-sm wrap-anywhere">
            {t("addressInvalid", { example: issueAddress(EXAMPLE_ISSUE) })}
          </ErrorLine>
        ) : null}
      </div>
      <TriageDialogFooter
        saving={saving}
        refusal={refusal}
        onCancel={onClose}
      />
    </form>
  );
}
