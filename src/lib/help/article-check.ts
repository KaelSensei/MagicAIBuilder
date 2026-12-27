/**
 * What an article must hold before players see it, and what makes it outlive
 * the site it describes (I-64 requirements 1.2 and 1.4).
 *
 * Site context, pure. Read by the test of `src/content/help/`, not by a page:
 * the articles ship with the code, so they are checked once, before the merge.
 * The types of `article.ts` refuse an incomplete article when the code
 * compiles; these checks refuse what a type cannot see.
 *
 * @module help/article-check
 */
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import {
  textsOf,
  type ArticleText,
  type HelpArticle,
  type QuotedLabel,
} from "./article";
import type { Inline } from "./rich-text";

/** Longer than this, a search engine cuts the summary. */
const MAX_SUMMARY_LENGTH = 160;
const ANCHOR = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The site an article is compared with. */
export interface CheckedSite {
  /** A control's words by their full message key; undefined when the key is gone. */
  readonly label: (locale: SupportedLocale, key: string) => string | undefined;
  /** A file's source by its path from the repository's root; undefined when it is gone. */
  readonly source: (file: string) => string | undefined;
  /** Whether a page exists at a locale-free path, its `#anchor` included. */
  readonly hasPage: (path: string) => boolean;
  readonly hasTerm: (id: string) => boolean;
  /** Whether an initiative, such as `I-10`, has a spec. */
  readonly hasSpec: (initiative: string) => boolean;
}

/**
 * Everything that keeps an article from being shown.
 *
 * @returns one sentence per problem, each starting with the article's slug;
 *   none when the article matches the site
 */
export function articleProblems(
  article: HelpArticle,
  site: CheckedSite
): readonly string[] {
  const { initiative, labels, slug, sources, texts } = article;
  const written = SUPPORTED_LOCALES.flatMap((locale) => {
    const text = texts[locale];
    return text === undefined ? [] : [{ locale, text }];
  });

  return [
    ...(site.hasSpec(initiative) ? [] : [`${initiative} has no spec`]),
    ...sources.flatMap((source) =>
      source.kind === "code" && site.source(source.file) === undefined
        ? [`the source ${source.file} is gone`]
        : []
    ),
    ...Object.entries(labels).flatMap(([key, label]) =>
      labelProblems(key, label, site)
    ),
    ...written.flatMap(({ locale, text }) =>
      [
        ...wordingProblems(text),
        ...sectionProblems(text, texts.en),
        ...quotationProblems(text, labels, site),
      ].map((problem) => `${locale}: ${problem}`)
    ),
  ].map((problem) => `${slug}: ${problem}`);
}

/** Whether the control is still on the site, under the words the article was written with. */
function labelProblems(
  key: string,
  label: QuotedLabel,
  site: CheckedSite
): readonly string[] {
  return [
    ...usageProblems(key, label, site),
    ...SUPPORTED_LOCALES.flatMap((locale) => {
      const current = site.label(locale, key);
      if (current === undefined) return [`the message "${key}" is gone`];
      // A plural or a name to fill in would show its code.
      if (current.includes("{")) return [`"${key}" is not a fixed text`];
      return current === label[locale]
        ? []
        : [
            `"${key}" now reads "${current}", not "${label[locale]}": read the article again`,
          ];
    }),
  ];
}

/** Whether the file named with a control still shows it. */
function usageProblems(
  key: string,
  { file }: QuotedLabel,
  site: CheckedSite
): readonly string[] {
  const source = site.source(file);
  if (source === undefined) return [`${file}, which shows "${key}", is gone`];
  return showsMessage(source, key) ? [] : [`${file} no longer shows "${key}"`];
}

/** Whether a component names a message, by its full key or from any namespace above it. */
function showsMessage(source: string, key: string): boolean {
  const parts = key.split(".");
  return parts.some((_, index) =>
    source.includes(`"${parts.slice(index).join(".")}"`)
  );
}

function wordingProblems(text: ArticleText): readonly string[] {
  const { checkedOn, sections, summary, title } = text;
  const words = [title, summary, ...sections.map((section) => section.title)];
  const isBlank =
    words.some((word) => word.trim() === "") ||
    textsOf(text).some((pieces) => pieces.length === 0);

  return [
    ...(isBlank ? ["a text is blank"] : []),
    ...(summary.length > MAX_SUMMARY_LENGTH
      ? [`the summary is over ${MAX_SUMMARY_LENGTH} characters`]
      : []),
    ...(DAY.test(checkedOn) && !Number.isNaN(Date.parse(checkedOn))
      ? []
      : [`"${checkedOn}" is not a day`]),
  ];
}

/** A link to `#anchor` must work whatever the language of the page. */
function sectionProblems(
  text: ArticleText,
  english: ArticleText
): readonly string[] {
  const ids = text.sections.map(({ id }) => id);
  const expected = english.sections.map(({ id }) => id);

  return [
    ...ids.flatMap((id) => (ANCHOR.test(id) ? [] : [`"${id}" is no anchor`])),
    ...(new Set(ids).size === ids.length ? [] : ["two sections share an id"]),
    ...(ids.join() === expected.join()
      ? []
      : ["its sections are not those of the English text"]),
  ];
}

/** Whether every part the text reads from the site can be read. */
function quotationProblems(
  text: ArticleText,
  labels: HelpArticle["labels"],
  site: CheckedSite
): readonly string[] {
  const parts = textsOf(text)
    .flat()
    .flatMap((piece) => (typeof piece === "string" ? [] : [piece]));
  const quoted = new Set(
    parts.flatMap((part) => (part.kind === "label" ? [part.key] : []))
  );

  return [
    ...parts.flatMap((part) => partProblems(part, labels, site)),
    ...Object.keys(labels).flatMap((key) =>
      quoted.has(key) ? [] : [`it lists "${key}" but never names it`]
    ),
  ];
}

function partProblems(
  part: Inline,
  labels: HelpArticle["labels"],
  site: CheckedSite
): readonly string[] {
  switch (part.kind) {
    case "label":
      return Object.hasOwn(labels, part.key)
        ? []
        : [`it names "${part.key}" without listing it`];
    case "link":
      return site.hasPage(part.path) ? [] : [`there is no page ${part.path}`];
    case "term":
      return site.hasTerm(part.id)
        ? []
        : [`the glossary has no word "${part.id}"`];
    case "fact":
      return [];
    default: {
      const exhaustive: never = part;
      return exhaustive;
    }
  }
}
