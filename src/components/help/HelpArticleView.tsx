/**
 * One help article at `/help/<slug>` (I-64 requirement 3.3): its sections at
 * their anchors, the glossary words it uses, its sources and what to read next.
 *
 * Site context, ui; no state, rendered on the server.
 * Not responsible for: the text, in `src/content/help/`.
 *
 * @module components/help/HelpArticleView
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { SourceLink } from "@/components/glossary/SourceLink";
import { LINK_CLASS, Section } from "@/components/methods/MethodLayout";
import { Link } from "@/i18n/navigation";
import type { SupportedLocale } from "@/i18n/routing";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import type { ArticleCard, LocalizedArticle } from "@/lib/help/article";
import {
  HELP_PATH,
  helpArticlePath,
  type HelpSlug,
} from "@/lib/help/help-paths";
import { HelpCards } from "./HelpCards";
import { HelpPage } from "./HelpPage";
import { HelpBlock } from "./HelpText";

/** The way back to the index, above the title. */
function BackToHelp() {
  const t = useTranslations("help");
  return (
    <Link href={HELP_PATH} className={`${LINK_CLASS} text-sm`}>
      {t("all")}
    </Link>
  );
}

/** A row of links under its title. */
function LinkRow({ children }: { readonly children: ReactNode }) {
  return <ul className="flex flex-wrap gap-x-5 text-sm">{children}</ul>;
}

/**
 * An article in the reader's language.
 *
 * @param related - what to read next, in the reader's language
 */
export function HelpArticleView({
  article,
  related,
}: {
  readonly article: LocalizedArticle;
  readonly related: readonly ArticleCard[];
}) {
  const t = useTranslations("help");
  const format = useFormatter();
  const checkedOn = format.dateTime(new Date(article.checkedOn), {
    dateStyle: "long",
    timeZone: "UTC",
  });

  return (
    <HelpPage
      above={<BackToHelp />}
      title={article.title}
      intro={article.summary}
    >
      {article.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title}>
          {section.blocks.map((block, index) => (
            <HelpBlock key={`${section.id}-${index}`} block={block} />
          ))}
        </Section>
      ))}
      {article.terms.length === 0 ? null : (
        <Section id="terms" title={t("terms")}>
          <LinkRow>
            {article.terms.map(({ id, name }) => (
              <li key={id}>
                <Link href={`${GLOSSARY_PATH}#${id}`} className={LINK_CLASS}>
                  {name}
                </Link>
              </li>
            ))}
          </LinkRow>
        </Section>
      )}
      {article.links.length === 0 ? null : (
        <Section id="sources" title={t("sources")}>
          <LinkRow>
            {article.links.map((link) => (
              <li key={link.kind === "rule" ? link.rule : link.label}>
                <SourceLink link={link} />
              </li>
            ))}
          </LinkRow>
        </Section>
      )}
      <Section id="related" title={t("related")}>
        <HelpCards cards={related} />
      </Section>
      <p className="text-sm text-[var(--text-secondary)]">
        {t("checkedOn", { date: checkedOn })}
      </p>
    </HelpPage>
  );
}

/**
 * What an address shows when its article is not written in the reader's
 * language: that it is not, and the way to the one that exists. The text itself
 * never stands under another language's address (I-64 requirement 8.3).
 */
export function HelpArticleElsewhere({
  slug,
  language,
}: {
  readonly slug: HelpSlug;
  readonly language: SupportedLocale;
}) {
  const t = useTranslations("help");
  return (
    <HelpPage
      above={<BackToHelp />}
      title={t("englishOnly.title")}
      intro={t("englishOnly.text")}
    >
      <Link
        href={helpArticlePath(slug)}
        locale={language}
        hrefLang={language}
        className={`${LINK_CLASS} self-start`}
      >
        {t("englishOnly.open")}
      </Link>
    </HelpPage>
  );
}
