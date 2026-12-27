import { getLocale, getTranslations } from "next-intl/server";
import { MyReports } from "@/components/bug-report/MyReports";
import { Header } from "@/components/layout/Header";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { redirect } from "@/i18n/navigation";
import { logRouteFailure } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import {
  readSentBugReports,
  SENT_REPORTS_SHOWN,
} from "@/lib/bug-report/bug-report-server";
import type { SentBugReport } from "@/lib/bug-report/bug-report-store";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("settings.myReports", {
  // One player's own reports: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/**
 * Settings → My reports (I-52 slice 5). Private, as Settings → Account is: a
 * guest is sent to sign in. The account comes from the session and the address
 * takes no reference, so nobody can ask for somebody else's report.
 */
export default async function MyReportsPage() {
  const { session } = await requireAuth();
  if (!session) {
    return redirect({ href: "/auth/signin", locale: await getLocale() });
  }
  const [t, reports] = await Promise.all([
    getTranslations("problemReport.mine"),
    readReports(session.user.id),
  ]);
  return (
    <div className="flex h-dvh flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 space-y-6 overflow-y-auto p-6"
      >
        <header className="space-y-1">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            {t("title")}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{t("intro")}</p>
          <p className="text-sm text-[var(--text-secondary)]">
            {t("anonymous")}
          </p>
        </header>
        <ButtonLink href="/report-problem" variant="secondary">
          {t("report")}
        </ButtonLink>
        {reports === null ? (
          <ErrorLine className="text-sm">{t("unreadable")}</ErrorLine>
        ) : (
          <MyReports reports={reports} limit={SENT_REPORTS_SHOWN} />
        )}
      </main>
    </div>
  );
}

/** The player's reports, or null when the store does not answer. */
async function readReports(
  senderId: string
): Promise<readonly SentBugReport[] | null> {
  try {
    return await readSentBugReports(senderId);
  } catch (error) {
    logRouteFailure(error, "/settings/my-reports");
    return null;
  }
}
