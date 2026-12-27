/**
 * Help articles in a list: the title that opens each one, and its summary.
 *
 * Site context, ui, shared by the index, its search and the end of an article;
 * no state.
 *
 * @module components/help/HelpCards
 */
import { useLocale, useTranslations } from "next-intl";
import { BODY_CLASS, LINK_CLASS } from "@/components/methods/MethodLayout";
import { Link } from "@/i18n/navigation";
import type { ArticleCard } from "@/lib/help/article";
import { helpArticlePath } from "@/lib/help/help-paths";

/** The small words beside a title, or under a summary. */
export const CARD_NOTE_CLASS = "text-[0.8125rem] text-[var(--text-secondary)]";

/**
 * One article, as an item of a list. An article the reader's language does not
 * have yet is marked "Available in English" and opens in English, never under
 * a title that pretends otherwise (I-64 requirement 8.3).
 *
 * @param note - why the article is in the list, when its title does not say it
 */
export function HelpCard({
  card: { slug, title, summary, language },
  note,
}: {
  readonly card: ArticleCard;
  readonly note?: string;
}) {
  const t = useTranslations("help");
  const locale = useLocale();
  // Only a foreign article names its language: the page's is the default.
  const foreign = language === locale ? undefined : language;

  return (
    <li className="flex flex-col gap-1">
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
          <span className={CARD_NOTE_CLASS}>{t("englishOnly.label")}</span>
        )}
      </div>
      <p
        lang={foreign}
        className={`${BODY_CLASS} text-[var(--text-secondary)]`}
      >
        {summary}
      </p>
      {note === undefined ? null : <p className={CARD_NOTE_CLASS}>{note}</p>}
    </li>
  );
}

/** One line per article. */
export function HelpCards({
  cards,
}: {
  readonly cards: readonly ArticleCard[];
}) {
  return (
    <ul className="flex flex-col gap-4">
      {cards.map((card) => (
        <HelpCard key={card.slug} card={card} />
      ))}
    </ul>
  );
}
