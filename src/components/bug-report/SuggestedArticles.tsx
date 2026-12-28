"use client";
/**
 * Help articles that speak of what the player is describing, beside the report
 * form (I-64 requirement 7.2).
 *
 * Site context, ui. The index loads with the player's first words and is
 * searched in the browser: nothing typed is sent or kept for this. The articles
 * are an offer. They take no press to pass, and without their index the form is
 * the same.
 *
 * @module components/bug-report/SuggestedArticles
 */
import { useDeferredValue, useId, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LINK_CLASS } from "@/components/methods/MethodLayout";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { Link } from "@/i18n/navigation";
import type { OnDemandPart } from "@/lib/async/on-demand-part";
import type { ArticleCard } from "@/lib/help/article";
import { HELP_INDEX } from "@/lib/help/help-index";
import { helpArticlePath } from "@/lib/help/help-paths";
import type { HelpSearchIndex } from "@/lib/help/search";
import { suggestArticles } from "@/lib/help/suggest-articles";
import { servedLocaleFor } from "@/lib/seo/alternates";

const NONE: readonly ArticleCard[] = [];

/**
 * Under the description, and to its right where the page leaves room for it:
 * the column is 672 px wide, and from 1,280 px this fits in its margin.
 */
const PLACE_CLASS =
  "mt-4 rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm xl:absolute xl:top-0 xl:left-full xl:mt-0 xl:ml-6 xl:w-64";

/** One article, in a new tab: the text being written stays in this one. */
function ArticleLink({
  card: { slug, title, language },
}: {
  readonly card: ArticleCard;
}) {
  const t = useTranslations("deck.ruleWhy");
  // Only an article the page's language does not have names its own.
  const foreign = language === useLocale() ? undefined : language;
  return (
    <Link
      href={helpArticlePath(slug)}
      locale={foreign}
      hrefLang={foreign}
      target="_blank"
      prefetch={false}
      className={LINK_CLASS}
    >
      <span>
        <span lang={foreign}>{title}</span>{" "}
        <span className="sr-only">{t("opensInNewTab")}</span>
      </span>
    </Link>
  );
}

interface SuggestedArticlesProps {
  /** What the player has typed so far. */
  readonly description: string;
  /** What is searched: the page's language, unless a test passes its own. */
  readonly index?: OnDemandPart<HelpSearchIndex>;
}

/** Three articles at most, or nothing. Its parent places it (`relative`). */
export function SuggestedArticles({
  description,
  index: givenIndex,
}: SuggestedArticlesProps) {
  const t = useTranslations("problemReport.articles");
  const locale = servedLocaleFor(useLocale());
  const index = useOnDemandPart(
    givenIndex ?? HELP_INDEX[locale],
    description !== ""
  );
  // The field answers each key first; the articles follow.
  const typed = useDeferredValue(description);
  const found = useMemo(
    () =>
      index.status === "ready" ? suggestArticles(index.value, typed) : NONE,
    [index, typed]
  );
  const titleId = useId();

  return (
    <>
      {/* Always in the page: a screen reader only announces what changes in a region it knows. */}
      <p aria-live="polite" className="sr-only">
        {t("count", { count: found.length })}
      </p>
      {found.length === 0 ? null : (
        <section aria-labelledby={titleId} className={PLACE_CLASS}>
          <h2 id={titleId} className="font-semibold text-[var(--text-primary)]">
            {t("title")}
          </h2>
          <ul className="mt-2 space-y-1">
            {found.map((card) => (
              <li key={card.slug}>
                <ArticleLink card={card} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
