import { getLocale, getTranslations } from "next-intl/server";
import { MyReportsLink } from "@/components/bug-report/MyReportsLink";
import { AccountDataSection } from "@/components/settings/AccountDataSection";
import { AccountDeletionSection } from "@/components/settings/AccountDeletionSection";
import { HelpPanelsSection } from "@/components/settings/HelpPanelsSection";
import { ModerationDecisionsSection } from "@/components/settings/ModerationDecisionsSection";
import { SettingsLinkCard } from "@/components/settings/SettingsLinkCard";
import { UsernameSection } from "@/components/settings/UsernameSection";
import { Header } from "@/components/layout/Header";
import { redirect } from "@/i18n/navigation";
import { ownershipProofOf } from "@/lib/account-deletion/delete-account";
import { accountStore } from "@/lib/account-deletion/prisma-account-store";
import { requireAuth } from "@/lib/auth/helpers";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";
import { readOwnUsername } from "@/lib/social/own-username";

export const generateMetadata = fixedPageMetadata("settings.account", {
  // A private page about one account: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/**
 * Settings → Account: a signed-in player chooses their username, reads the
 * moderators' decisions about their content, downloads their account archive
 * and deletes their account (I-38 slices 5 and 9).
 *
 * Private: `/settings` is not a public path (`src/lib/auth/public-paths.ts`),
 * so the middleware sends a signed-out visitor to sign-in. The page does the
 * same for a device whose account was deleted from another one: the middleware
 * reads the token only, not the account.
 */
export default async function AccountSettingsPage() {
  const { session } = await requireAuth();
  if (!session) {
    return redirect({ href: "/auth/signin", locale: await getLocale() });
  }
  const { user, provenAt } = session;
  const [t, proof, account] = await Promise.all([
    getTranslations("settings.account"),
    ownershipProofOf(
      { store: accountStore, now: Date.now },
      { userId: user.id, provenAt }
    ),
    readOwnUsername(user.id),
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
        <UsernameSection initialUsername={account?.username ?? null} />
        <ModerationDecisionsSection />
        <SettingsLinkCard page="security" />
        <SettingsLinkCard page="printings" />
        <HelpPanelsSection />
        <AccountDataSection />
        <MyReportsLink />
        <AccountDeletionSection
          accountId={user.id}
          email={user.email ?? ""}
          proof={proof}
        />
      </main>
    </div>
  );
}
