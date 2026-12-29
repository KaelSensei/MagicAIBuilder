import { WantedListPageClient } from "@/components/collection/wanted/WantedListPageClient";
import { Header } from "@/components/layout/Header";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("collection.wanted", {
  // One player's own list: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/** The player's wanted list (I-56 slice 1). Private: the middleware sends a guest to sign in. */
export default function WantedListPage() {
  return (
    <div className="flex h-dvh flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <WantedListPageClient />
    </div>
  );
}
