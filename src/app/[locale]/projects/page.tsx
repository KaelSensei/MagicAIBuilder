import { ProjectsPageClient } from "@/components/deck/projects/ProjectsPageClient";
import { Header } from "@/components/layout/Header";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("projects.list", {
  // One player's own projects: nothing a search engine should list.
  robots: { index: false, follow: false },
});

/** The player's deck projects (I-113 slice 2). Private: the middleware sends a guest to sign in. */
export default function ProjectsPage() {
  return (
    <div className="flex h-dvh flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <ProjectsPageClient />
    </div>
  );
}
