import { getLocale, getTranslations } from "next-intl/server";
import { Header } from "@/components/layout/Header";
import { PasswordSection } from "@/components/settings/security/PasswordSection";
import { SecuritySettings } from "@/components/settings/security/SecuritySettings";
import { redirect } from "@/i18n/navigation";
import { requireAuth } from "@/lib/auth/helpers";
import { credentialsStore } from "@/lib/auth/reauthentication/prisma-credentials-store";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("settings.security", {
  // One player's own sessions: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/**
 * Settings → Security (I-61 slices 4 and 6). Private, as Settings → Account is: a
 * guest, and a browser whose session was ended elsewhere, are sent to sign in.
 */
export default async function SecuritySettingsPage() {
  const { session } = await requireAuth();
  if (!session) {
    return redirect({ href: "/auth/signin", locale: await getLocale() });
  }
  const [t, credentials] = await Promise.all([
    getTranslations("settings.security"),
    credentialsStore.credentialsOf(session.user.id),
  ]);
  // The hash stays here: the browser learns only whether there is one.
  const hasPassword = (credentials?.passwordHash ?? null) !== null;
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
        <PasswordSection
          hasPassword={hasPassword}
          email={session.user.email ?? ""}
        />
        <SecuritySettings />
      </main>
    </div>
  );
}
