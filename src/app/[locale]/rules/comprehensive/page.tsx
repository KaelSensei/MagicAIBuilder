/**
 * The Comprehensive Rules reference page.
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`), but it is
 * kept out of search engines' index (I-34 slice 2): it reproduces Wizards'
 * text verbatim, so it is not this site's page to offer. A `noindex` page
 * declares no canonical address, like the empty commander page, and the
 * sitemap does not list it. Metadata comes from the `rules.comprehensive`
 * entry of the `metadata` catalogue.
 */
import { Header } from "@/components/layout/Header";
import { publicPageMetadata } from "@/lib/seo/page-metadata";
import { loadComprehensiveRules } from "@/modules/rules-reference/server";
import { ComprehensiveRulesView } from "@/modules/rules-reference/ui/ComprehensiveRulesView";

export const generateMetadata = publicPageMetadata(
  "rules.comprehensive",
  "/rules/comprehensive",
  { robots: { index: false } }
);

interface ComprehensiveRulesPageProps {
  readonly searchParams: Promise<{
    chapter?: string;
    rule?: string;
    q?: string;
  }>;
}

export default async function ComprehensiveRulesPage({
  searchParams,
}: ComprehensiveRulesPageProps) {
  const { chapter, rule, q } = await searchParams;
  const rules = loadComprehensiveRules();

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <ComprehensiveRulesView
        rules={rules}
        requestedChapter={chapter}
        requestedRule={rule}
        requestedQuery={q}
      />
    </div>
  );
}
