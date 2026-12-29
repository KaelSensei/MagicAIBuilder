"use client";
/**
 * The report form (I-52 requirements 2.3, 3.2 and 3.3): what it is about, the
 * player's words, their consent to name a deck, and what will be sent.
 *
 * A failed send leaves every field as it was, so the player can send again.
 *
 * @module components/bug-report/BugReportForm
 */
import { useId, useRef, useState, type Ref, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { textAreaShellClassName } from "@/components/ui/Input";
import {
  BUG_REPORT_KINDS,
  MAX_DESCRIPTION_LENGTH,
  MAX_EXPECTED_LENGTH,
  type BugReportDraft,
  type BugReportKind,
} from "@/lib/bug-report/bug-report";
import { SuggestedArticles } from "./SuggestedArticles";
import type {
  BugReportFormState,
  BugReportFormStatus,
} from "./use-bug-report-form";
import { WhatWillBeSent } from "./WhatWillBeSent";

/** A tick box or a radio button with its words: 44 px high for any pointer. */
const CHOICE_CLASS =
  "flex min-h-11 items-center gap-2.5 text-sm text-[var(--text-primary)]";
const LABEL_CLASS = "block text-sm font-medium text-[var(--text-primary)]";

function KindChoice({
  kind,
  onChange,
}: {
  readonly kind: BugReportKind;
  readonly onChange: (kind: BugReportKind) => void;
}) {
  const t = useTranslations("problemReport.form");
  const name = useId();
  return (
    <fieldset>
      <legend className={LABEL_CLASS}>{t("kind")}</legend>
      <div className="mt-1 flex flex-wrap gap-x-6">
        {BUG_REPORT_KINDS.map((option) => (
          <label key={option} className={CHOICE_CLASS}>
            <input
              type="radio"
              name={name}
              checked={option === kind}
              onChange={() => onChange(option)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {t(`kinds.${option}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What happened, or the idea; an empty one is refused beside the field. */
function DescriptionField({
  ref,
  draft,
  missing,
  readOnly,
  onChange,
}: {
  readonly ref: Ref<HTMLTextAreaElement>;
  readonly draft: BugReportDraft;
  readonly missing: boolean;
  readonly readOnly: boolean;
  readonly onChange: (description: string) => void;
}) {
  const t = useTranslations("problemReport.form");
  const id = useId();
  const hintId = `${id}-hint`;
  const missingId = `${id}-missing`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={LABEL_CLASS}>
        {t(draft.kind === "suggestion" ? "idea" : "description")}
      </label>
      <textarea
        id={id}
        ref={ref}
        value={draft.description}
        onChange={(event) => onChange(event.target.value)}
        required
        readOnly={readOnly}
        rows={6}
        maxLength={MAX_DESCRIPTION_LENGTH}
        aria-invalid={missing}
        aria-describedby={missing ? `${hintId} ${missingId}` : hintId}
        className={textAreaShellClassName}
      />
      <p id={hintId} className="text-xs text-[var(--text-secondary)]">
        {t("descriptionHint", { max: MAX_DESCRIPTION_LENGTH })}
      </p>
      {missing ? (
        <ErrorLine id={missingId} className="text-sm">
          {t("descriptionMissing")}
        </ErrorLine>
      ) : null}
    </div>
  );
}

/** Why the last send stored nothing, or nothing while there is no refusal. */
function Refusal({ status }: { readonly status: BugReportFormStatus }) {
  const t = useTranslations("problemReport.refused");
  switch (status.kind) {
    case "writing":
    case "sending":
    case "received":
      return null;
    case "deck-unavailable":
      return <ErrorLine className="text-sm">{t("deckUnavailable")}</ErrorLine>;
    case "too-many":
      return (
        <ErrorLine className="text-sm">
          {t("tooMany", { minutes: status.retryAfterMinutes })}
        </ErrorLine>
      );
    case "failed":
      return <ErrorLine className="text-sm">{t("failed")}</ErrorLine>;
    default: {
      const unhandled: never = status;
      return unhandled;
    }
  }
}

/** The form's fields, its list of what will be sent and its one button. */
export function BugReportForm({ form }: { readonly form: BugReportFormState }) {
  const t = useTranslations("problemReport.form");
  const { draft, edit, report, status } = form;
  const [missing, setMissing] = useState(false);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const sending = status.kind === "sending";

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (report.description === "") {
      setMissing(true);
      descriptionRef.current?.focus();
      return;
    }
    void form.send();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <KindChoice kind={draft.kind} onChange={(kind) => edit({ kind })} />

      <div className="relative">
        <DescriptionField
          ref={descriptionRef}
          draft={draft}
          missing={missing}
          readOnly={sending}
          onChange={(description) => {
            setMissing(false);
            edit({ description });
          }}
        />
        <SuggestedArticles description={draft.description} />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${fieldId}-expected`} className={LABEL_CLASS}>
          {t("expected")}
        </label>
        <textarea
          id={`${fieldId}-expected`}
          value={draft.expected}
          onChange={(event) => edit({ expected: event.target.value })}
          readOnly={sending}
          rows={3}
          maxLength={MAX_EXPECTED_LENGTH}
          className={textAreaShellClassName}
        />
      </div>

      {form.deckId === null ? null : (
        <label className={CHOICE_CLASS}>
          <input
            type="checkbox"
            checked={form.deckAttached}
            onChange={(event) => form.attachDeck(event.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--accent)]"
          />
          {t("attachDeck")}
        </label>
      )}

      <WhatWillBeSent report={report} />

      <div className="space-y-3">
        <Refusal status={status} />
        {/* Not disabled while it sends: the button would lose the focus. */}
        <Button
          type="submit"
          size="md"
          aria-disabled={sending}
          className="min-h-11"
        >
          {t(sending ? "sending" : "send")}
        </Button>
      </div>
    </form>
  );
}
