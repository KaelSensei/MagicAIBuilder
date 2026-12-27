/**
 * The help centre's index at `/help` (I-64 requirements 3.1, 3.2 and 6.1): the
 * search, the articles by area, then the glossary and the methods.
 *
 * Site context, ui; rendered on the server, except the search box.
 * Not responsible for: the articles, in `src/content/help/articles.ts`.
 *
 * @module components/help/HelpIndexView
 */
import { useTranslations } from "next-intl";
import {
  BODY_CLASS,
  LINK_CLASS,
  Section,
} from "@/components/methods/MethodLayout";
import { Link } from "@/i18n/navigation";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { HELP_AREAS, type ArticleCard } from "@/lib/help/article";
import type { HelpSearchIndex } from "@/lib/help/search";
import { METHODS_PATH } from "@/lib/methods/method";
import { HelpCards } from "./HelpCards";
import { HelpPage } from "./HelpPage";
import { HelpSearch } from "./HelpSearch";

/**
 * Everything the help centre holds. An area without an article is left out.
 *
 * @param cards - every article, in the order each area lists its own
 * @param searchIndex - the same articles and the glossary, ready to search
 */
export function HelpIndexView({
  cards,
  searchIndex,
}: {
  readonly cards: readonly ArticleCard[];
  readonly searchIndex: HelpSearchIndex;
}) {
  const t = useTranslations("help");
  const glossary = useTranslations("glossary");
  const methods = useTranslations("methods");
  const reference = [
    {
      path: GLOSSARY_PATH,
      name: glossary("title"),
      says: t("reference.glossary"),
    },
    { path: METHODS_PATH, name: methods("link"), says: t("reference.methods") },
  ];

  return (
    <HelpPage title={t("title")} intro={t("intro")}>
      <HelpSearch index={searchIndex} />
      {HELP_AREAS.map((area) => {
        const own = cards.filter((card) => card.area === area);
        return own.length === 0 ? null : (
          <Section key={area} id={area} title={t(`areas.${area}`)}>
            <HelpCards cards={own} />
          </Section>
        );
      })}
      <Section id="reference" title={t("reference.title")}>
        <ul className="flex flex-col gap-4">
          {reference.map(({ path, name, says }) => (
            <li key={path} className="flex flex-col items-start gap-1">
              <Link href={path} className={LINK_CLASS}>
                {name}
              </Link>
              <p className={`${BODY_CLASS} text-[var(--text-secondary)]`}>
                {says}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </HelpPage>
  );
}
