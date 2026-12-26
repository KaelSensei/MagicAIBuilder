import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { isCommanderSlug } from "@/lib/community/commander-slug";
import { preconPath } from "@/lib/precon/precon-path";
import { hreflangPaths, localePath, siteUrl } from "./alternates";
import { INDEXED_FIXED_PAGE_PATHS, isIndexableProfile } from "./index-policy";

/**
 * Sitemap construction, kept separate from the route so it can be tested
 * without a database.
 *
 * **Share tokens are never emitted.** `/share/<token>` is a capability URL: the
 * token is unguessable and the sharing dialog promises "anyone with this link
 * can view your deck", which is a promise about who receives the link. The
 * route that serves it checks `shareEnabled` and never `isPublic`, so a deck
 * the owner has kept private is fully readable at its token — by design, for
 * whoever they sent it to. Publishing those tokens to search engines turned
 * "anyone with this link" into "anyone at all", for decks that were never
 * marked public. `isPublic` exists precisely to mark the ones that were.
 *
 * What belongs here instead is the surfaces the middleware already treats as
 * public and #517 gave a canonical: public decks, public profiles and commander
 * discovery. Those were all missing. The fixed-text pages offered to search
 * engines (`INDEXED_FIXED_PAGE_PATHS`: the Game Changers page, the release notes) joined
 * them in I-34, and the page of each official precon in I-17.
 */

/** A deck the owner marked `isPublic`. */
export interface PublicDeck {
  readonly id: string;
  readonly updatedAt: Date;
}

/** A user who has claimed a profile slug. */
export interface PublicProfile {
  readonly username: string;
  readonly updatedAt: Date;
  /** Decks the owner marked `isPublic`, the only ones the profile page lists. */
  readonly publicDeckCount: number;
}

/** A commander with at least one public deck. */
export interface CommanderPage {
  readonly slug: string;
  readonly updatedAt: Date;
}

/** An official precon the catalogue publishes (I-17). */
export interface PreconPage {
  readonly id: string;
  /** The day its list was read, `YYYY-MM-DD`: a published list changes only with a new reading. */
  readonly sourceReadAt: string;
}

export interface SitemapSources {
  readonly decks: readonly PublicDeck[];
  readonly profiles: readonly PublicProfile[];
  readonly commanders: readonly CommanderPage[];
  readonly precons: readonly PreconPage[];
  /** Passed in rather than read, so the output is reproducible in tests. */
  readonly now: Date;
}

type SitemapEntry = MetadataRoute.Sitemap[number];
type ChangeFrequency = NonNullable<SitemapEntry["changeFrequency"]>;

/**
 * One entry, with an hreflang alternate per served locale plus `x-default`.
 *
 * The alternates come from `hreflangPaths`, the same set behind the
 * `<link rel="alternate">` tags #517 puts on the pages themselves. A sitemap
 * that disagreed with the page would give a crawler two answers.
 *
 * @param path Locale-free path, starting with a slash.
 * @param lastModified When the page's content last changed, or `undefined`
 *   when no stored date covers it: the entry then states no date rather than
 *   a guess (`lastmod` is optional, https://www.sitemaps.org/protocol.html,
 *   read 2026-12-11).
 */
function entryFor(
  path: string,
  lastModified: Date | undefined,
  changeFrequency: ChangeFrequency,
  priority: number
): SitemapEntry {
  const base = siteUrl();
  const languages: Record<string, string> = {};

  for (const [hreflang, href] of Object.entries(hreflangPaths(path))) {
    languages[hreflang] = `${base}${href}`;
  }

  return {
    url: `${base}${localePath(routing.defaultLocale, path)}`,
    ...(lastModified === undefined ? {} : { lastModified }),
    changeFrequency,
    priority,
    alternates: { languages },
  };
}

/**
 * Every URL this site wants indexed.
 *
 * A profile is listed only while it shows a public deck, the same rule its
 * page uses to declare `noindex` (see `isIndexableProfile`). The fixed-text
 * pages offered to search engines are listed whatever the database holds,
 * from the list their metadata also reads (`INDEXED_FIXED_PAGE_PATHS`).
 *
 * @param sources Public records already read from the database.
 * @returns Sitemap entries, home page first.
 */
export function buildSitemap(sources: SitemapSources): MetadataRoute.Sitemap {
  return [
    entryFor("/", sources.now, "weekly", 1),
    // A fixed page's text has no stored date, and the Game Changers page reads
    // its two lists live from Scryfall, so these entries state none, the
    // release notes included. Wizards changes those lists a few times a year
    // (`GAME_CHANGERS_LIST_SOURCE`), hence "monthly"; 0.5 is the protocol's
    // default priority.
    ...INDEXED_FIXED_PAGE_PATHS.map((path) =>
      entryFor(path, undefined, "monthly", 0.5)
    ),
    ...sources.precons.map(({ id, sourceReadAt }) =>
      entryFor(preconPath(id), new Date(sourceReadAt), "monthly", 0.6)
    ),
    ...sources.decks.map((deck) =>
      entryFor(`/deck/${deck.id}`, deck.updatedAt, "weekly", 0.7)
    ),
    ...sources.profiles.flatMap((profile) =>
      isIndexableProfile(profile.publicDeckCount)
        ? [entryFor(`/u/${profile.username}`, profile.updatedAt, "weekly", 0.6)]
        : []
    ),
    ...sources.commanders.map((commander) =>
      entryFor(
        `/commanders/${commander.slug}/decks`,
        commander.updatedAt,
        "daily",
        0.8
      )
    ),
  ];
}

/**
 * Collapses decks to one entry per commander, keeping the most recent change.
 *
 * A commander page lists every public deck led by that commander, so its
 * freshness is the freshest deck on it. A slug the commander page would answer
 * with a 404 (see `isCommanderSlug`) is dropped.
 *
 * @param decks Public decks carrying a commander slug.
 * @returns One page per usable commander slug.
 */
export function collapseToCommanders(
  decks: readonly { readonly slug: string; readonly updatedAt: Date }[]
): readonly CommanderPage[] {
  const newest = new Map<string, Date>();

  for (const deck of decks) {
    // A name with no ASCII letter or digit slugs to "" or to hyphens only,
    // and the commander page answers both with a 404.
    if (!isCommanderSlug(deck.slug)) continue;

    const seen = newest.get(deck.slug);
    if (seen === undefined || deck.updatedAt > seen)
      newest.set(deck.slug, deck.updatedAt);
  }

  return [...newest].map(([slug, updatedAt]) => ({ slug, updatedAt }));
}
