/**
 * One precon line's decks side by side (I-106 slice 2).
 *
 * Signed-out visitors can read it, as everything under `/precons`
 * (`src/lib/auth/public-paths.ts`). Like the catalogue page it is not offered
 * to search engines through the sitemap. `line` is the set code the decks
 * shipped in; one the catalogue does not hold is not found.
 *
 * The server puts the whole comparison in the page, from a copy kept ten
 * minutes (`line-comparison-cache.ts`). The page itself is rendered at each
 * visit: with a `generateStaticParams`, a line rendered after the build
 * answered 404 under `/fr` (Next.js 15.5.31, E2E stack, 2026-12-25).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PreconComparisonView } from "@/components/precon/PreconComparisonView";
import type { LineComparison } from "@/lib/precon/line-comparison";
import { loadLineComparison } from "@/lib/precon/line-comparison-read";
import { preconLineMetadata } from "@/lib/precon/line-metadata";

/** The route's segments, as Next.js supplies them. */
interface PreconLinePageProps {
  readonly params: Promise<{ readonly locale: string; readonly line: string }>;
}

/** The line the address names; not found when the catalogue holds none. */
async function lineOf(
  params: PreconLinePageProps["params"]
): Promise<LineComparison> {
  const { line } = await params;
  const found = await loadLineComparison(line);
  if (found === null) notFound();
  return found;
}

/** Title and description naming the line (`preconLineMetadata`). */
export async function generateMetadata({
  params,
}: PreconLinePageProps): Promise<Metadata> {
  const { locale } = await params;
  return preconLineMetadata(locale, await lineOf(params));
}

/** The comparison page. No session, no deck. */
export default async function PreconLinePage({ params }: PreconLinePageProps) {
  const line = await lineOf(params);
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <PreconComparisonView line={line} />
    </div>
  );
}
