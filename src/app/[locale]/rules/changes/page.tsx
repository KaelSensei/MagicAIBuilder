/**
 * What changed in Commander, announcement by announcement (I-48 slice 3).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`). It is kept out of search
 * engines' index until its French text has been reviewed (I-48 5.6), so the sitemap does not list
 * it. Metadata comes from the `rules.changes` entry of the `metadata` catalogue.
 */
import { Header } from "@/components/layout/Header";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";
import { CommanderChangesView } from "@/modules/rules-reference/ui/CommanderChangesView";

export const generateMetadata = fixedPageMetadata("rules.changes", {
  robots: { index: false },
});

export default function CommanderChangesPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <CommanderChangesView />
    </div>
  );
}
