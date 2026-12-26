/**
 * The words of Commander and of this site, explained (`/help/glossary`, I-64
 * slice 2).
 *
 * Signed-out visitors can read it (`src/lib/auth/public-paths.ts`), and it is
 * offered to search engines. It reads no session and no request data, so it
 * renders at build time, once per served language, with that language's words
 * alone.
 */
import { getTranslations } from "next-intl/server";
import { GlossaryView } from "@/components/glossary/GlossaryView";
import { Header } from "@/components/layout/Header";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { bracketFacts } from "@/lib/glossary/bracket-facts";
import { GLOSSARY_PATH, localizeTerms } from "@/lib/glossary/term";
import { servedLocaleFor } from "@/lib/seo/alternates";
import {
  indexedPageMetadata,
  type LocaleMetadataProps,
} from "@/lib/seo/page-metadata";

export const generateMetadata = indexedPageMetadata("glossary", GLOSSARY_PATH);

/** The glossary, in the language of the address. */
export default async function GlossaryPage({ params }: LocaleMetadataProps) {
  const locale = servedLocaleFor((await params).locale);
  const [bracket, glossary] = await Promise.all([
    getTranslations({ locale, namespace: "deck.bracket" }),
    getTranslations({ locale, namespace: "glossary.brackets" }),
  ]);
  const facts = bracketFacts(locale, { bracket, glossary });

  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <GlossaryView terms={localizeTerms(GLOSSARY_TERMS, locale, facts)} />
    </div>
  );
}
