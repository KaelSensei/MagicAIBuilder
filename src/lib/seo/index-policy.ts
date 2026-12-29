/**
 * Which public pages are offered to search engines (I-34, spec §4).
 *
 * Page metadata and the sitemap both call these rules, so a page cannot carry
 * `noindex` while the sitemap still lists it, or the reverse. A page that is
 * not indexable still renders for visitors: it declares `noindex` and is left
 * out of the sitemap. robots.txt never disallows it, because a crawler has to
 * fetch the page to read its `noindex`.
 */
import { routing, type SupportedLocale } from "@/i18n/routing";
import { HELP_ARTICLE_PATHS, HELP_PATH } from "@/lib/help/help-paths";

/**
 * The fixed-text pages offered to search engines, by locale-free path. Each
 * one names its canonical address and its versions in every served locale
 * through `indexedPageMetadata`, which accepts no other path (I-34 5.2), and
 * the sitemap lists each one (I-34 4.1). The Comprehensive
 * Rules page is absent: it reproduces Wizards' text, so it asks not to be
 * indexed (I-34 slice 2).
 */
export const INDEXED_FIXED_PAGE_PATHS = [
  HELP_PATH,
  ...HELP_ARTICLE_PATHS,
  "/help/glossary",
  "/methods",
  "/rules/game-changers",
  "/whats-new",
] as const;

/** The path of a fixed-text page offered to search engines. */
export type IndexedFixedPagePath = (typeof INDEXED_FIXED_PAGE_PATHS)[number];

/**
 * Pages whose French no French reader has reviewed yet (I-34 5.3). Take a path
 * out once its French is reviewed: the French page is then offered as well.
 */
const FRENCH_AWAITING_REVIEW: ReadonlySet<string> =
  new Set<IndexedFixedPagePath>([HELP_PATH, ...HELP_ARTICLE_PATHS, "/methods"]);

/**
 * Whether a page is offered to search engines in a language. While it is not,
 * readers still open it there: it declares `noindex`, and neither the sitemap
 * nor its version in the default language names it as an alternate.
 *
 * @param path The page's locale-free path.
 */
export function isOfferedIn(locale: SupportedLocale, path: string): boolean {
  return locale === routing.defaultLocale || !FRENCH_AWAITING_REVIEW.has(path);
}

/** The fewest public decks a profile lists before it is offered for indexing. */
const MIN_PUBLIC_DECKS_TO_INDEX_PROFILE = 1;

/**
 * Whether a public profile is offered to search engines.
 *
 * A profile page lists only its owner's public decks, so a profile without one
 * is an empty page however many private decks stand behind it.
 *
 * @param publicDeckCount Decks the owner marked `isPublic`.
 * @returns True once the profile lists at least one public deck.
 */
export function isIndexableProfile(publicDeckCount: number): boolean {
  return publicDeckCount >= MIN_PUBLIC_DECKS_TO_INDEX_PROFILE;
}
