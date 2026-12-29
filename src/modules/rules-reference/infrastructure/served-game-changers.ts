/**
 * The Game Changers the server puts in the page itself, so their images start
 * loading with the page instead of after its JavaScript and a list request.
 *
 * Rules reference context, `infrastructure/`. It reads the same Scryfall
 * searches as the browser's hook (`hooks/useGameChangers.ts`), through the same
 * shared cache, and keeps only what a tile and its zoom draw: the page is
 * prefetched from the site's header, so its weight is paid on every page. The
 * browser loads the whole cards afterwards.
 *
 * @module rules-reference/infrastructure/served-game-changers
 */
import "server-only";
import { isScryfallSearchResponse } from "@/lib/scryfall/guards";
import {
  mergeLocalizedPrintings,
  toScryfallLang,
} from "@/lib/scryfall/localized";
import { fetchSearchPage } from "@/lib/scryfall/server-fetch";
import { readThrough, SEARCH_CACHE } from "@/lib/scryfall/shared-cache";
import {
  type SearchCacheKey,
  searchCacheRowKey,
} from "@/lib/scryfall/shared-cache-keys";
import type { ScryfallCard, ScryfallImageUris } from "@/lib/scryfall/types";

/** The list is 59 cards long (2026-12-14) and a Scryfall page holds 175. */
const MAX_PAGES = 3;

/** No visitor causes this read, so it spends no visitor's fill budget. */
const allowFill = () => Promise.resolve({ allowed: true } as const);

/** One search page, from the shared cache or Scryfall, or `null` when neither answers. */
async function readSearchPage(key: SearchCacheKey) {
  const { outcome } = await readThrough(SEARCH_CACHE, searchCacheRowKey(key), {
    allowFill,
    fetchOwnCopy: () => fetchSearchPage(key),
  });
  if (outcome.kind !== "hit" && outcome.kind !== "filled") return null;
  const page: unknown = outcome.data;
  return isScryfallSearchResponse(page) ? page : null;
}

/** Every card of a search, or `null` when a page of it could not be read. */
async function readWholeSearch(
  query: string,
  multilingual: boolean,
  page = 1
): Promise<readonly ScryfallCard[] | null> {
  const answer = await readSearchPage({ query, page, multilingual });
  if (answer === null) return null;
  if (!answer.has_more || page >= MAX_PAGES) return answer.data;
  const rest = await readWholeSearch(query, multilingual, page + 1);
  return rest === null ? null : [...answer.data, ...rest];
}

/** The two image versions the page draws: the tile's and the zoom's. */
function drawnImages(
  uris: ScryfallImageUris | undefined
): ScryfallImageUris | undefined {
  return uris && { grid: uris.grid, thumb: uris.thumb, display: uris.display };
}

/** The card with only the fields a tile and its zoom draw. */
function drawnCard(card: ScryfallCard): ScryfallCard {
  const front = card.card_faces?.[0];
  return {
    id: card.id,
    name: card.name,
    printed_name: card.printed_name,
    type_line: card.type_line,
    printed_type_line: card.printed_type_line,
    lang: card.lang,
    cmc: card.cmc,
    color_identity: card.color_identity,
    image_uris: drawnImages(card.image_uris),
    card_faces: front && [
      {
        name: front.name,
        printed_name: front.printed_name,
        type_line: front.type_line,
        printed_type_line: front.printed_type_line,
        image_uris: drawnImages(front.image_uris),
      },
    ],
  };
}

/**
 * The Game Changers in the reader's language, reduced to what the page draws.
 *
 * @param locale - the page's locale; a card with no printing in it stays English
 * @returns the cards in Scryfall's order, or `null` when a search failed or found no card: the
 *   browser then loads the list itself, as it does for the banlist. Always
 *   `null` in a build on GitHub Actions, which has no database and must not
 *   depend on Scryfall answering
 */
export async function loadServedGameChangers(
  locale: string
): Promise<readonly ScryfallCard[] | null> {
  if (process.env.GITHUB_ACTIONS === "true") return null;
  const lang = toScryfallLang(locale);
  const [english, localized] = await Promise.all([
    readWholeSearch("is:gamechanger", false),
    lang === "en" ? [] : readWholeSearch(`is:gamechanger lang:${lang}`, true),
  ]);
  // The list is never empty: an empty answer is a failed read too.
  if (!english?.length || localized === null) return null;
  return mergeLocalizedPrintings(english, localized).map(drawnCard);
}
