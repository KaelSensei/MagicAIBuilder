/**
 * Help articles in a list: the title that opens each one, and its summary.
 *
 * Site context, ui, shared by the index and the end of an article; no state,
 * rendered on the server.
 *
 * @module components/help/HelpCards
 */
import { useLocale, useTranslations } from "next-intl";
import { BODY_CLASS, LINK_CLASS } from "@/components/methods/MethodLayout";
import { Link } from "@/i18n/navigation";
import type { ArticleCard } from "@/lib/help/article";
import { helpArticlePath } from "@/lib/help/help-paths";

/**
 * One line per article. An article the reader's language does not have yet is
 * marked "Available in English" and opens in English, never under a title that
 * pretends otherwise (I-64 requirement 8.3).
 */
export function HelpCards({
  cards,
}: {
  readonly cards: readonly ArticleCard[];
}) {
  const t = useTranslations("help");
  const locale = useLocale();

  return (
    <ul className="flex flex-col gap-4">
      {cards.map(({ slug, title, summary, language }) => {
        // Only a foreign article names its language: the page's is the default.
        const foreign = language === locale ? undefined : language;
        return (
          <li key={slug} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-3">
              <Link
                href={helpArticlePath(slug)}
                locale={foreign}
                hrefLang={foreign}
                lang={foreign}
                className={LINK_CLASS}
              >
                {title}
              </Link>
              {foreign === undefined ? null : (
                <span className="text-[0.8125rem] text-[var(--text-secondary)]">
                  {t("englishOnly.label")}
                </span>
              )}
            </div>
            <p
              lang={foreign}
              className={`${BODY_CLASS} text-[var(--text-secondary)]`}
            >
              {summary}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
