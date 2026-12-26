/**
 * Which public pages are offered to search engines (I-34, spec §4).
 *
 * Page metadata and the sitemap both call these rules, so a page cannot carry
 * `noindex` while the sitemap still lists it, or the reverse. A page that is
 * not indexable still renders for visitors: it declares `noindex` and is left
 * out of the sitemap. robots.txt never disallows it, because a crawler has to
 * fetch the page to read its `noindex`.
 */

/**
 * The fixed-text pages offered to search engines, by locale-free path. Each
 * one names its canonical address and its versions in every served locale
 * through `indexedPageMetadata`, which accepts no other path (I-34 5.2), and
 * the sitemap lists each one (I-34 4.1). The Comprehensive
 * Rules page is absent: it reproduces Wizards' text, so it asks not to be
 * indexed (I-34 slice 2).
 */
export const INDEXED_FIXED_PAGE_PATHS = [
  "/help/glossary",
  "/rules/game-changers",
  "/whats-new",
] as const;

/** The path of a fixed-text page offered to search engines. */
export type IndexedFixedPagePath = (typeof INDEXED_FIXED_PAGE_PATHS)[number];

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
