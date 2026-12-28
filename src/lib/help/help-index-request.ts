/**
 * Fetches the index of the help search for a page that is not a help page: the
 * report form and the builder (I-64 slices 9 and 10). The request names a
 * language and nothing else: what a player types is searched in the browser.
 *
 * Zod parses at the boundary (ADR 0003). `help-index.ts` loads this module with
 * a dynamic `import()`, which keeps Zod out of every first load: import it no
 * other way from the browser.
 *
 * @module help/help-index-request
 */
import { z } from "zod";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { HELP_AREAS } from "./article";
import { HELP_PATH, HELP_SLUGS } from "./help-paths";
import type { HelpSearchIndex } from "./search";

const indexSchema = z.object({
  articles: z.array(
    z.object({
      card: z.object({
        slug: z.enum(HELP_SLUGS),
        area: z.enum(HELP_AREAS),
        title: z.string(),
        summary: z.string(),
        language: z.enum(SUPPORTED_LOCALES),
      }),
      title: z.string(),
      headings: z.string(),
      termIds: z.array(z.string()),
    })
  ),
  terms: z.array(
    z.object({
      term: z.object({
        id: z.string(),
        name: z.string(),
        definition: z.string(),
      }),
      names: z.array(z.string()),
    })
  ),
}) satisfies z.ZodType<HelpSearchIndex>;

/**
 * Where the index of one language stands. The locale is always written, English
 * too: the dot keeps the middleware off the file, so nothing would add it.
 */
export function helpIndexPath(locale: SupportedLocale): string {
  return `/${locale}${HELP_PATH}/search-index.json`;
}

/**
 * The index in a JSON body, not trusted yet: a tab left open can be older than
 * the site that answers it.
 *
 * @throws when the body is not an index
 */
export function readHelpIndex(body: unknown): HelpSearchIndex {
  return indexSchema.parse(body);
}

/** The index of one language. Rejects when it does not arrive whole. */
export async function fetchHelpIndex(
  locale: SupportedLocale
): Promise<HelpSearchIndex> {
  const response = await fetch(helpIndexPath(locale));
  if (!response.ok) {
    throw new Error(`The help index answered ${response.status}`);
  }
  return readHelpIndex(await response.json());
}
