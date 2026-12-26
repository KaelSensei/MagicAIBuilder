/**
 * The address of a deck's embed, `/embed/deck/{id}?theme=…&lang=…` (I-36
 * requirement 2.3): written by the dialog that hands out the snippet, read by
 * the route that answers it.
 *
 * Community context, pure, for the browser and the server alike.
 *
 * @module embed/embed-options
 */
import type { SupportedLocale } from "@/i18n/routing";
import { servedLocaleFor } from "@/lib/seo/alternates";

/** The looks an embed can take; `auto` follows the reader's own light or dark setting. */
export const EMBED_THEMES = ["auto", "light", "dark"] as const;

/** One of {@link EMBED_THEMES}. */
export type EmbedTheme = (typeof EMBED_THEMES)[number];

/** What the address of an embed chooses. */
export interface EmbedOptions {
  readonly theme: EmbedTheme;
  readonly lang: SupportedLocale;
}

const THEME_PARAM = "theme";
const LANG_PARAM = "lang";

/**
 * Reads what an embed's address asks for. Never fails and never hands back the
 * raw text: an unknown theme is `auto`, an unknown language the default one.
 *
 * @param query - the query string of the request
 */
export function embedOptionsOf(query: URLSearchParams): EmbedOptions {
  const theme = query.get(THEME_PARAM);
  return {
    theme: EMBED_THEMES.find((known) => known === theme) ?? "auto",
    lang: servedLocaleFor(query.get(LANG_PARAM) ?? ""),
  };
}

/**
 * The path of a deck's embed, from the site's root.
 *
 * @param deckId - the deck's id
 * @param options - its theme and language, both always written out, so a
 *   snippet keeps its look if a default ever changes
 */
export function deckEmbedPath(deckId: string, options: EmbedOptions): string {
  const query = new URLSearchParams({
    [THEME_PARAM]: options.theme,
    [LANG_PARAM]: options.lang,
  });
  return `/embed/deck/${encodeURIComponent(deckId)}?${query}`;
}
