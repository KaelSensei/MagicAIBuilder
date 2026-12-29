import { getLocale } from "next-intl/server";
import { ApiKeysPageClient } from "@/components/settings/ApiKeysPageClient";
import { Header } from "@/components/layout/Header";
import { redirect } from "@/i18n/navigation";
import { requireAuth } from "@/lib/auth/helpers";
import type { HelpPanelId } from "@/lib/help/help-panels";
import { panelDismissalStore } from "@/lib/help/prisma-panel-dismissal-store";
import { logger } from "@/lib/logger";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("settings.apiKeys", {
  // Credentials management has nothing a search engine should index, and a
  // listing of the page would only advertise where keys live.
  robots: { index: false, follow: false },
});

/** Settings → API keys. Private, as Settings → Account is: a guest is sent to sign in. */
export default async function ApiKeysPage() {
  const { session } = await requireAuth();
  if (!session) {
    return redirect({ href: "/auth/signin", locale: await getLocale() });
  }
  return (
    <div className="flex h-dvh flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <Header />
      <ApiKeysPageClient
        dismissedPanels={await dismissedPanelsOf(session.user.id)}
      />
    </div>
  );
}

/** Read here so that the panel is there, or not, from the first paint. A help panel never costs the page. */
async function dismissedPanelsOf(
  userId: string
): Promise<readonly HelpPanelId[] | null> {
  try {
    return await panelDismissalStore.read(userId);
  } catch (error) {
    logger.error(
      error instanceof Error ? error : String(error),
      "/settings/api-keys, help panels"
    );
    return null;
  }
}
