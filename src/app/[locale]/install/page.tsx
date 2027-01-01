/**
 * The install help page (I-40 slice 3, requirement 2.5).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`). It reads
 * no session, no deck and no request data, so it renders at build time.
 * Metadata comes from the `installHelp` entry of the `metadata` catalogue.
 */
import { Header } from "@/components/layout/Header";
import { InstallHelpView } from "@/components/pwa/InstallHelpView";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = publicPageMetadata("installHelp", "/install");

/** The install help page. No session, no deck. */
export default function InstallHelpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <InstallHelpView />
    </div>
  );
}
