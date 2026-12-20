/**
 * The answer of `GET /oembed` (I-46 requirement 2.7): who made a deck or profile
 * page, for a chat app that shows an author line above a link.
 *
 * Follows https://oembed.com/ (read 2026-12-20), with one difference: the
 * specification answers 401 for a private resource, which would tell a stranger
 * that the deck exists. Here a private deck answers as an unknown one does.
 *
 * @module seo/oembed-response
 */
import "server-only";
import { displayNameOf } from "@/lib/social/display-name";
import { localePath, siteUrl } from "./alternates";
import type { LinkAuthor, LinkAuthorLookup } from "./link-author";
import { parseOembedUrl, type OembedTarget } from "./oembed";
import { metadataTranslations } from "./page-metadata";
import { SITE_NAME } from "./social-preview";

/** The one format served, and the one a request that names none gets. */
const JSON_FORMAT = "json";

/**
 * One minute, as for the deck image (`/og/deck/{id}`), so the author of a deck
 * turned private stops showing as soon as its image does. The 404 carries it
 * too: a header of its own would tell the two answers' causes apart, and a deck
 * made public is found within the same minute.
 */
const HEADERS = { "Cache-Control": "public, max-age=60, s-maxage=60" };

/**
 * The author line of a page, in oEmbed's own field names.
 *
 * An author with no name and no username gets the words the deck page uses, in
 * the page's language, and no `author_url`: they have no profile to open.
 */
async function authorLine({ locale }: OembedTarget, author: LinkAuthor) {
  const t = await metadataTranslations(locale, "deck");
  const profile =
    author.username === null
      ? {}
      : {
          author_url: siteUrl() + localePath(locale, `/u/${author.username}`),
        };

  return {
    version: "1.0",
    type: "link",
    author_name: displayNameOf(author) ?? t("unknownAuthor"),
    ...profile,
    provider_name: SITE_NAME,
    provider_url: siteUrl(),
  };
}

/**
 * Answers one oEmbed request.
 *
 * @param query The request's query string: `url`, and optionally `format`.
 * @param findAuthor Looks up who made the page.
 * @returns The author line of the page as JSON; 404 when the address names no
 *   page a stranger may open; 501 for a format other than JSON.
 * @throws whatever the lookup throws when the database is unavailable
 */
export async function oembedResponse(
  query: URLSearchParams,
  findAuthor: LinkAuthorLookup
): Promise<Response> {
  // Before the address: the refusal must not depend on what the address names.
  if ((query.get("format") ?? JSON_FORMAT) !== JSON_FORMAT) {
    return Response.json({ error: "Only format=json" }, { status: 501 });
  }

  const target = parseOembedUrl(query.get("url"));
  const author = target === null ? null : await findAuthor(target);
  if (target === null || author === null) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: HEADERS }
    );
  }
  return Response.json(await authorLine(target, author), { headers: HEADERS });
}
