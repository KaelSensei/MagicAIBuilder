"use client";
/**
 * The body of `/report-problem`: the form, then the reference of the report
 * once it is received.
 *
 * The page renders at build time, and the form reads the address and the
 * device, so it appears once the page has hydrated.
 *
 * @module components/bug-report/BugReportPanel
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { BugReportForm } from "./BugReportForm";
import { useBugReportForm } from "./use-bug-report-form";

interface BugReportPanelProps {
  /** The commit the page was built from, sent with the report. */
  readonly build: string;
}

/** The form, or a line that says it is loading until the page has hydrated. */
export function BugReportPanel({ build }: BugReportPanelProps) {
  const t = useTranslations("problemReport");
  const hydrated = useHasHydrated();
  if (!hydrated) {
    return (
      <output className="block text-sm text-[var(--text-secondary)]">
        {t("loading")}
      </output>
    );
  }
  return <BugReportFlow build={build} />;
}

function BugReportFlow({ build }: BugReportPanelProps) {
  const form = useBugReportForm(build);
  return form.status.kind === "received" ? (
    <Received
      reference={form.report.reference}
      canFollow={form.report.context.signedIn}
      onRestart={form.restart}
    />
  ) : (
    <BugReportForm form={form} />
  );
}

/** Says the report arrived. Its title takes the focus the form's button had. */
function Received({
  reference,
  canFollow,
  onRestart,
}: {
  readonly reference: string;
  /** Whether the report is linked to an account, which lists it in Settings. */
  readonly canFollow: boolean;
  readonly onRestart: () => void;
}) {
  const t = useTranslations("problemReport.received");
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => titleRef.current?.focus(), []);

  return (
    <section className="space-y-4 text-sm text-[var(--text-secondary)]">
      <h2
        ref={titleRef}
        tabIndex={-1}
        className="flex items-center gap-2 text-lg font-semibold text-[var(--text-primary)] outline-none"
      >
        <StatusIcon status="ok" className="h-5 w-5" />
        {t("title")}
      </h2>
      <p>{t("reference", { reference })}</p>
      <div className="flex flex-wrap gap-3">
        {canFollow ? (
          <ButtonLink
            href="/settings/my-reports"
            size="md"
            className="min-h-11"
          >
            {t("follow")}
          </ButtonLink>
        ) : null}
        <Button
          variant="secondary"
          size="md"
          onClick={onRestart}
          className="min-h-11"
        >
          {t("another")}
        </Button>
        <ButtonLink href="/" variant="ghost" size="md" className="min-h-11">
          {t("home")}
        </ButtonLink>
      </div>
    </section>
  );
}
