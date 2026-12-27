import { getTranslations } from "next-intl/server";
import { ReportProblemLine } from "@/components/bug-report/ReportProblemLine";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("settings.accountDeleted", {
  // Where one browser lands once: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/**
 * Where a browser lands once its account is deleted (I-38 slice 5). Public, as
 * nobody is signed in any more (`src/lib/auth/public-paths.ts`). It has no
 * header, so its own link leads back to the site.
 */
export default async function AccountDeletedPage() {
  const t = await getTranslations("settings.account.deleted");
  return (
    <main
      id="main-content"
      className="flex min-h-dvh items-center justify-center bg-[var(--background)] px-4 text-sm text-[var(--text-secondary)]"
    >
      <div className="w-full max-w-md space-y-4">
        <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--text-primary)]">
          <StatusIcon status="ok" className="h-5 w-5" />
          {t("title")}
        </h1>
        <p>{t("body")}</p>
        <p>{t("delay")}</p>
        <ButtonLink href="/" size="md">
          {t("home")}
        </ButtonLink>
        <ReportProblemLine />
      </div>
    </main>
  );
}
