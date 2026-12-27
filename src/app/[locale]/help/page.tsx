/**
 * The help centre's index (`/help`, I-64 slices 3 and 7).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`). It reads
 * no session and no request data, so it renders at build time, once per served
 * language, and works without JavaScript.
 */
import { setRequestLocale } from "next-intl/server";
import { HelpIndexView } from "@/components/help/HelpIndexView";
import { Header } from "@/components/layout/Header";
import { HELP_ARTICLES } from "@/content/help/articles";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { localizeTerms } from "@/lib/glossary/term";
import { articleCard } from "@/lib/help/article";
import { HELP_PATH } from "@/lib/help/help-paths";
import { helpSearchIndex } from "@/lib/help/search-index";
import { siteWords } from "@/lib/help/site-words";
import { servedLocaleFor } from "@/lib/seo/alternates";
import {
  indexedPageMetadata,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";

export const generateMetadata = indexedPageMetadata("help", HELP_PATH);

/** The index, in the language of the address. */
export default async function HelpIndexPage({ params }: LocaleMetadataProps) {
  const locale = servedLocaleFor((await params).locale);
  // Without it, next-intl would read the request and make the page dynamic.
  setRequestLocale(locale);
  const { facts } = await siteWords(locale);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <HelpIndexView
        cards={HELP_ARTICLES.map((article) => articleCard(article, locale))}
        searchIndex={helpSearchIndex(
          HELP_ARTICLES,
          localizeTerms(GLOSSARY_TERMS, locale, facts),
          locale
        )}
      />
    </div>
  );
}
