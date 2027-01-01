/**
 * The public precon catalogue (I-17 slice 1).
 *
 * Signed-out visitors can read it. The page renders the stored versions and
 * does not load a player's deck.
 */
import { Header } from "@/components/layout/Header";
import { PreconCatalogueView } from "@/components/precon/PreconCatalogueView";
import { summaryOf } from "@/lib/precon/catalogue";
import { PUBLISHED_PRECONS } from "@/lib/precon/published-precons";
import { publicPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = publicPageMetadata("precons", "/precons");

/** The catalogue page. No session, no deck. */
export default function PreconsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <PreconCatalogueView precons={PUBLISHED_PRECONS.map(summaryOf)} />
    </div>
  );
}
