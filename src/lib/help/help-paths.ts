/**
 * The addresses of the help centre, without their locale (I-64 requirement
 * 3.1). The search-engine policy, the pages and the articles read them here.
 *
 * Site context, pure and small: `lib/seo/index-policy.ts` imports it, so it
 * never imports an article.
 *
 * @module help/help-paths
 */

/** The index of the help centre. */
export const HELP_PATH = "/help";

/**
 * Every article, by the last part of its address, the same in every language.
 * Other sites link to them: do not rename one.
 */
export const HELP_SLUGS = [
  "brackets-and-game-changers",
  "cards-you-own",
  "choose-a-printing",
  "export-a-deck",
  "free-mulligan",
  "getting-started",
  "import-a-deck",
  "share-a-deck",
  "troubleshooting",
  "your-account",
] as const;

/** The last part of an article's address. */
export type HelpSlug = (typeof HELP_SLUGS)[number];

/** The page of one article. */
export type HelpArticlePath = `${typeof HELP_PATH}/${HelpSlug}`;

/** The page of the article `slug` names. */
export function helpArticlePath(slug: HelpSlug): HelpArticlePath {
  return `${HELP_PATH}/${slug}`;
}

/** The page of every article. */
export const HELP_ARTICLE_PATHS: readonly HelpArticlePath[] =
  HELP_SLUGS.map(helpArticlePath);

/** The article an address names, or null when there is none. */
export function helpSlugOf(value: string): HelpSlug | null {
  return HELP_SLUGS.find((slug) => slug === value) ?? null;
}
