/**
 * ComprehensiveRulesView: the server-rendered browser for the Comprehensive
 * Rules. One chapter (or the glossary) is rendered at a time, selected via the
 * `?chapter=` query param or a rule's address, `?rule=903.9a` (I-47 3.3); navigation is plain
 * locale-aware links, and rule numbers in the text link to their rule (3.4).
 *
 * The view receives the parsed rules from the page, which loads them through
 * the context's `server.ts`; `ui/` never reads the file itself (ADR 0002).
 */
import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  chapterOfRule,
  searchComprehensiveRules,
  type ComprehensiveRules,
} from "@/modules/rules-reference";
import { RulesSearchResults } from "@/modules/rules-reference/ui/RulesSearchResults";
import { RulesChapterArticle } from "@/modules/rules-reference/ui/RulesChapterArticle";
import { RulesPageTabs } from "@/modules/rules-reference/ui/RulesPageTabs";

const GLOSSARY_KEY = "glossary";

/**
 * The effective date is a calendar day stored at midnight UTC. Formatting it
 * in UTC keeps the day the file states, whatever the server's time zone.
 */
const EFFECTIVE_DATE_FORMAT = {
  dateStyle: "long",
  timeZone: "UTC",
} as const satisfies Intl.DateTimeFormatOptions;

/**
 * An entry of the contents. The open one is heavier and sits on a fill, so it
 * does not stand out by colour alone.
 */
const CONTENTS_LINK_CLASS =
  "block rounded px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] aria-[current=page]:bg-[var(--accent-soft)] aria-[current=page]:font-medium aria-[current=page]:text-[var(--text-primary)]";

interface ComprehensiveRulesViewProps {
  /** The parsed rules edition to show, loaded by the page. */
  readonly rules: ComprehensiveRules;
  /** Raw `?chapter=` value: a chapter number like "903", or "glossary". */
  readonly requestedChapter?: string;
  /** Raw `?rule=` value: a rule like "903.9a", whose chapter opens at it (I-47 3.3). */
  readonly requestedRule?: string;
  /** Raw `?q=` value; blank means no search. */
  readonly requestedQuery?: string;
}

/**
 * The Comprehensive Rules browser: the effective date, the search form, the
 * contents navigation and one chapter or the glossary.
 *
 * A Server Component: it renders on the server from the parsed `rules` and
 * never ships the 1 MB document to the browser. An unknown `requestedChapter`
 * falls back to the first chapter; a blank `requestedQuery` hides the results
 * section. The effective date is formatted in UTC because the file states a
 * calendar day, not an instant.
 */
export async function ComprehensiveRulesView({
  rules,
  requestedChapter,
  requestedRule,
  requestedQuery = "",
}: ComprehensiveRulesViewProps) {
  const t = await getTranslations("rules");
  const format = await getFormatter();

  const allChapters = rules.sections.flatMap((s) => s.chapters);
  const ruleChapter =
    requestedRule === undefined ? null : chapterOfRule(requestedRule);
  const showGlossary =
    ruleChapter === null && requestedChapter === GLOSSARY_KEY;
  const wantedChapter = ruleChapter ?? requestedChapter;
  const activeChapter = showGlossary
    ? null
    : (allChapters.find((c) => c.number === wantedChapter) ?? allChapters[0]);
  const searchResults = searchComprehensiveRules(rules, requestedQuery);
  const showSearch = requestedQuery.trim().length > 0;

  return (
    <main
      id="main-content"
      className="flex-1 w-full max-w-7xl mx-auto px-4 pt-10 pb-20 sm:px-8 flex flex-col gap-6"
    >
      {/* Title */}
      <div>
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {t("comprehensive.title")}
        </h1>
        <p className="mt-2 max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("comprehensive.subtitle")}
          {rules.effectiveDate !== null &&
            ` ${t("comprehensive.effectiveDate", {
              date: format.dateTime(rules.effectiveDate, EFFECTIVE_DATE_FORMAT),
            })}`}
        </p>
      </div>

      {/* The rules pages, in the order ReferenceListTabs shows them */}
      <RulesPageTabs
        current="comprehensive"
        labels={{
          gameChangers: t("title"),
          comprehensive: t("comprehensive.tabLabel"),
          changes: t("changes.tabLabel"),
        }}
      />

      {/* Stacked on a phone: beside the field, the French button took three
          lines and passed the page's margin at 360 px (I-117). */}
      <form method="get" className="flex flex-col gap-2 max-w-2xl sm:flex-row">
        <label htmlFor="rules-search" className="sr-only">
          {t("comprehensive.search")}
        </label>
        <input
          id="rules-search"
          name="q"
          defaultValue={requestedQuery}
          placeholder={t("comprehensive.searchPlaceholder")}
          className="min-w-0 sm:flex-1 [@media(pointer:coarse)]:min-h-11 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
        />
        <button
          type="submit"
          className="w-fit [@media(pointer:coarse)]:min-h-11 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)]"
        >
          {t("comprehensive.search")}
        </button>
      </form>

      {showSearch && (
        <RulesSearchResults
          results={searchResults}
          title={t("comprehensive.searchResults")}
          empty={t("comprehensive.noResults")}
        />
      )}

      <div className="flex flex-col md:flex-row gap-8">
        {/* Contents navigation */}
        <nav
          aria-label={t("comprehensive.contents")}
          className="md:w-64 shrink-0 flex flex-col gap-4 md:max-h-[70vh] md:overflow-y-auto md:sticky md:top-6"
        >
          {rules.sections.map((section) => (
            <div key={section.number}>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1">
                {section.number}. {section.title}
              </p>
              <ul className="flex flex-col">
                {section.chapters.map((chapter) => (
                  <li key={chapter.number}>
                    <Link
                      href={{
                        pathname: "/rules/comprehensive",
                        query: { chapter: chapter.number },
                      }}
                      aria-current={
                        chapter.number === activeChapter?.number
                          ? "page"
                          : undefined
                      }
                      className={CONTENTS_LINK_CLASS}
                    >
                      {chapter.number}. {chapter.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link
            href={{
              pathname: "/rules/comprehensive",
              query: { chapter: GLOSSARY_KEY },
            }}
            aria-current={showGlossary ? "page" : undefined}
            className={CONTENTS_LINK_CLASS}
          >
            {t("comprehensive.glossary")}
          </Link>
        </nav>

        {/* Chapter content or glossary */}
        <div className="flex-1 min-w-0 max-w-[75ch]">
          {showGlossary ? (
            <article className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {t("comprehensive.glossary")}
              </h2>
              <dl className="flex flex-col gap-3">
                {rules.glossary.map((entry) => (
                  <div key={entry.term}>
                    <dt className="text-sm font-semibold text-[var(--text-primary)]">
                      {entry.term}
                    </dt>
                    <dd className="text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                      {entry.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ) : (
            activeChapter && (
              <RulesChapterArticle
                chapter={activeChapter}
                currentRule={ruleChapter === null ? undefined : requestedRule}
                linkLabel={(rule) => t("comprehensive.ruleLink", { rule })}
              />
            )
          )}
        </div>
      </div>
    </main>
  );
}
