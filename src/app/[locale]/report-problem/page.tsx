/**
 * The report form (`/report-problem`, I-52 slice 3).
 *
 * Signed-out visitors can open it (`src/lib/auth/public-paths.ts`). A page of
 * its own rather than a dialog: the header and the error pages only need a
 * link, so no other page loads the form. It renders at build time; the view
 * reads the address in the browser.
 */
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BugReportPanel } from "@/components/bug-report/BugReportPanel";
import { Header } from "@/components/layout/Header";
import { currentBuild } from "@/lib/bug-report/current-build";
import { servedLocaleFor } from "@/lib/seo/alternates";
import {
  fixedPageMetadata,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("reportProblem", {
  // A form, with an address per page it is opened from: nothing to list.
  robots: { index: false },
});

/** The form, in the language of the address. */
export default async function ReportProblemPage({
  params,
}: LocaleMetadataProps) {
  const locale = servedLocaleFor((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "problemReport" });

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <main
        id="main-content"
        className="mx-auto w-full max-w-2xl px-4 py-10 md:px-6"
      >
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {t("intro")}
        </p>
        <p className="mt-1 mb-8 text-sm text-[var(--text-secondary)]">
          {t("noReply")}
        </p>
        <BugReportPanel build={currentBuild()} />
      </main>
    </div>
  );
}
