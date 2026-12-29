import { getLocale, getTranslations } from "next-intl/server";
import { Header } from "@/components/layout/Header";
import { PinnedPrintings } from "@/components/settings/printings/PinnedPrintings";
import { PrintingRuleSettings } from "@/components/settings/printings/PrintingRuleSettings";
import { redirect } from "@/i18n/navigation";
import { requireAuth } from "@/lib/auth/helpers";
import { preferenceOf } from "@/lib/printing/printing-preference";
import { readPrintingRule } from "@/lib/printing/printing-preference-store";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("settings.printings", {
  // One player's own setting: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/**
 * Settings → Printings (I-57 requirement 1.8). Private, as Settings → Account
 * is: a guest is sent to sign in, and has the product's default rule meanwhile.
 */
export default async function PrintingSettingsPage() {
  const { session } = await requireAuth();
  if (!session) {
    return redirect({ href: "/auth/signin", locale: await getLocale() });
  }
  const [t, saved] = await Promise.all([
    getTranslations("settings.printings"),
    readPrintingRule(session.user.id),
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
        </header>
        <PrintingRuleSettings
          isSaved={saved !== null}
          preference={preferenceOf(saved ?? DEFAULT_PRINTING_RULE)}
        />
        <PinnedPrintings />
      </main>
    </div>
  );
}
