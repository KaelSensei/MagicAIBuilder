"use client";
/**
 * The state of the report form: what the player typed, the report it makes,
 * and what became of it.
 *
 * It runs in the browser only (`BugReportPanel` waits for hydration), so it
 * may read the device while it renders for the first time.
 *
 * @module components/bug-report/use-bug-report-form
 */
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { useSession } from "next-auth/react";
import {
  composeBugReport,
  newReference,
  type BugReport,
  type BugReportDraft,
} from "@/lib/bug-report/bug-report";
import {
  summarizeDevice,
  type DeviceSummary,
} from "@/lib/bug-report/device-summary";
import {
  readReportEntry,
  type ReportEntry,
} from "@/lib/bug-report/report-entry";
import {
  sendBugReport,
  type SendBugReportOutcome,
} from "@/lib/bug-report/send-bug-report";
import { servedLocaleFor } from "@/lib/seo/alternates";

const EMPTY_DRAFT: BugReportDraft = {
  kind: "bug",
  description: "",
  expected: "",
};

/** Where the form is: being written, on its way, or answered. */
export type BugReportFormStatus =
  { readonly kind: "writing" | "sending" } | SendBugReportOutcome;

/** The form, for `BugReportForm` to draw. */
export interface BugReportFormState {
  readonly draft: BugReportDraft;
  readonly edit: (fields: Partial<BugReportDraft>) => void;
  /** The deck the player may attach; null when the page they came from shows none. */
  readonly deckId: string | null;
  readonly deckAttached: boolean;
  readonly attachDeck: (attached: boolean) => void;
  /** Exactly what a send would carry now. */
  readonly report: BugReport;
  readonly status: BugReportFormStatus;
  readonly send: () => Promise<void>;
  /** Starts another report about the same page. */
  readonly restart: () => void;
}

/** @param build - the commit the page was built from */
export function useBugReportForm(build: string): BugReportFormState {
  const { entry, device } = useReportOrigin();
  const locale = servedLocaleFor(useLocale());
  const signedIn = useSession().status === "authenticated";
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [deckAttached, setDeckAttached] = useState(false);
  const [reference, setReference] = useState(newReference);
  const [status, setStatus] = useState<BugReportFormStatus>({
    kind: "writing",
  });

  const report = useMemo(
    () =>
      composeBugReport(draft, {
        reference,
        deckId: deckAttached ? entry.deckId : null,
        helpArticle: entry.helpArticle,
        context: {
          page: entry.page,
          locale,
          build,
          ...device,
          signedIn,
          errorDigest: entry.errorDigest,
          errorEventId: entry.errorEventId,
        },
      }),
    [draft, reference, deckAttached, entry, locale, build, device, signedIn]
  );

  /**
   * Applies a change, unless the report is on its way. After a failed send the
   * report may still have arrived: sent again unchanged, it keeps its reference
   * and is stored once; a changed one is another report.
   */
  const change = (apply: () => void) => {
    if (status.kind === "sending") return;
    if (status.kind !== "writing") setReference(newReference());
    setStatus({ kind: "writing" });
    apply();
  };

  return {
    draft,
    edit: (fields) =>
      change(() => setDraft((current) => ({ ...current, ...fields }))),
    deckId: entry.deckId,
    deckAttached,
    attachDeck: (attached) => change(() => setDeckAttached(attached)),
    report,
    status,
    send: async () => {
      if (status.kind === "sending") return;
      setStatus({ kind: "sending" });
      setStatus(await sendBugReport(report));
    },
    restart: () =>
      change(() => {
        setDraft(EMPTY_DRAFT);
        setDeckAttached(false);
      }),
  };
}

/**
 * Where the player came from and what they browse with, read once. The query
 * string then leaves the address bar, so a copied address holds no deck and no
 * error code (I-52 requirement 2.2).
 *
 * The router says the address: when a link opens the form, the address bar still
 * shows the page before while this one renders.
 */
function useReportOrigin(): {
  readonly entry: ReportEntry;
  readonly device: DeviceSummary;
} {
  const query = useSearchParams();
  const [origin] = useState(() => ({
    entry: readReportEntry(query.toString()),
    device: summarizeDevice({
      userAgent: navigator.userAgent,
      touchPoints: navigator.maxTouchPoints,
      viewportWidth: window.innerWidth,
    }),
  }));

  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return origin;
}
