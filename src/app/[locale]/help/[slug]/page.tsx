/**
 * One help article (`/help/<slug>`, I-64 slice 3).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`). It reads
 * no session and no request data: `generateStaticParams` names every article,
 * so each one renders at build time in each served language. A slug the help
 * centre does not have is not found.
 */
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import {
  HelpArticleElsewhere,
  HelpArticleView,
} from "@/components/help/HelpArticleView";
import { Header } from "@/components/layout/Header";
import { helpArticle } from "@/content/help/articles";
import type { SupportedLocale } from "@/i18n/routing";
import {
  articleCard,
  localizeArticle,
  type HelpArticle,
} from "@/lib/help/article";
import { HELP_SLUGS, helpArticlePath, helpSlugOf } from "@/lib/help/help-paths";
import { siteWords } from "@/lib/help/site-words";
import { servedLocaleFor } from "@/lib/seo/alternates";
import { indexedMetadata } from "@/lib/seo/page-metadata";

/** The route's segments, as Next.js supplies them. */
interface HelpArticlePageProps {
  readonly params: Promise<{ readonly locale: string; readonly slug: string }>;
}

/** Every article, each rendered at build time under every served language. */
export function generateStaticParams() {
  return HELP_SLUGS.map((slug) => ({ slug }));
}

/** The article the address names; not found when there is none. */
async function articleOf(params: HelpArticlePageProps["params"]): Promise<{
  readonly locale: SupportedLocale;
  readonly article: HelpArticle;
}> {
  const { locale, slug } = await params;
  const known = helpSlugOf(slug);
  if (known === null) notFound();
  return { locale: servedLocaleFor(locale), article: helpArticle(known) };
}

/** The article's own title and summary, in the languages it is written in. */
export async function generateMetadata({
  params,
}: HelpArticlePageProps): Promise<Metadata> {
  const { locale, article } = await articleOf(params);
  const written = article.texts[locale];
  if (written === undefined) {
    const t = await getTranslations({ locale, namespace: "help" });
    return { title: t("englishOnly.title"), robots: { index: false } };
  }

  return indexedMetadata(locale, helpArticlePath(article.slug), {
    title: written.title,
    description: written.summary,
  });
}

/** The article, in the language of the address. */
export default async function HelpArticlePage({
  params,
}: HelpArticlePageProps) {
  const { locale, article } = await articleOf(params);
  // Without it, next-intl would read the request and make the page dynamic.
  setRequestLocale(locale);
  const localized = localizeArticle(article, locale, await siteWords(locale));

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      {localized === null ? (
        <HelpArticleElsewhere slug={article.slug} language="en" />
      ) : (
        <HelpArticleView
          article={localized}
          related={article.related.map((slug) =>
            articleCard(helpArticle(slug), locale)
          )}
        />
      )}
    </div>
  );
}
