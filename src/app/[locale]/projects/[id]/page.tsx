import { ProjectPageClient } from "@/components/deck/projects/ProjectPageClient";
import { Header } from "@/components/layout/Header";
import { fixedPageMetadata } from "@/lib/seo/page-metadata";

export const generateMetadata = fixedPageMetadata("projects.project", {
  // One player's own project: nothing a search engine should list.
  robots: { index: false, follow: false },
});

interface ProjectPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

/** One deck project (I-113 slice 2). Private: the middleware sends a guest to sign in. */
export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params;
  return (
    <div className="flex h-dvh flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <ProjectPageClient id={id} />
    </div>
  );
}
