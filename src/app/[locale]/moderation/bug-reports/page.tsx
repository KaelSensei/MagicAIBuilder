/**
 * The problem reports, for moderators to read (`/moderation/bug-reports`,
 * I-52 slice 3).
 *
 * Anyone without moderation access gets 404, not 403, like
 * `/moderation/reports`, so the page's existence is not disclosed.
 */
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { BugReportInbox } from "@/components/bug-report/BugReportInbox";
import { Header } from "@/components/layout/Header";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { logRouteFailure } from "@/lib/api/route-kit";
import { auth } from "@/lib/auth/config";
import { isModerator } from "@/lib/auth/is-moderator";
import { REFERENCE_PATTERN } from "@/lib/bug-report/bug-report";
import { readBugReports } from "@/lib/bug-report/bug-report-server";
import type { BugReportPage } from "@/lib/bug-report/bug-report-store";

interface BugReportsPageProps {
  readonly searchParams: Promise<{ readonly before?: string | string[] }>;
}

/** The newest reports, or the ones before the report `?before=` names. */
export default async function BugReportsPage({
  searchParams,
}: BugReportsPageProps) {
  const session = await auth();
  if (!(await isModerator(session?.user?.id ?? null))) notFound();

  const { before } = await searchParams;
  const after =
    typeof before === "string" && REFERENCE_PATTERN.test(before)
      ? before
      : null;
  const t = await getTranslations("problemReport.inbox");
  const page = await readPage(after);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6"
      >
        <p className="text-xs font-medium text-[var(--accent-text)]">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-2xl font-bold">{t("title")}</h1>
        <p className="mt-2 mb-6 max-w-2xl text-sm text-[var(--text-secondary)]">
          {t("description")}
        </p>
        <div className="mb-6 flex flex-wrap gap-3">
          <ButtonLink
            href="/moderation/reports"
            variant="secondary"
            className="[@media(pointer:coarse)]:min-h-11"
          >
            {t("contentReports")}
          </ButtonLink>
          {after === null ? null : (
            <ButtonLink
              href="/moderation/bug-reports"
              variant="secondary"
              className="[@media(pointer:coarse)]:min-h-11"
            >
              {t("newest")}
            </ButtonLink>
          )}
        </div>
        {page === null ? (
          <ErrorLine className="text-sm">{t("unreadable")}</ErrorLine>
        ) : (
          <BugReportInbox page={page} />
        )}
      </main>
    </div>
  );
}

/** The reports, or null when the store does not answer. */
async function readPage(after: string | null): Promise<BugReportPage | null> {
  try {
    return await readBugReports(after);
  } catch (error) {
    logRouteFailure(error, "/moderation/bug-reports");
    return null;
  }
}
