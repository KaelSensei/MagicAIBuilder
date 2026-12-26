/**
 * GET /whats-new/feed.xml?locale={en|fr}: the release notes as an Atom feed
 * (I-52 requirement 1.7). Public, and it reads no session.
 *
 * The dot in the path keeps the middleware off it (`src/middleware.ts`
 * matcher), so next-intl never rewrites it: one address for every language,
 * outside `[locale]`.
 */
import { getTranslations } from "next-intl/server";
import { RELEASES } from "@/content/whats-new/releases";
import { servedLocaleFor } from "@/lib/seo/alternates";
import { ATOM_MEDIA_TYPE, releaseFeed } from "@/lib/whats-new/release-feed";
import { localizeReleases } from "@/lib/whats-new/release-note";

/**
 * Readers ask again and again for a text that changes only with a release: the
 * CDN answers them for an hour, and a deployment empties it.
 */
const CACHE_CONTROL = "public, max-age=0, s-maxage=3600";

/**
 * Answers the feed in the language of `locale`, in English when it is absent
 * or not served.
 */
export async function GET(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams.get("locale") ?? "";
  const locale = servedLocaleFor(asked);
  const t = await getTranslations({ locale, namespace: "whatsNew" });

  const feed = releaseFeed(localizeReleases(RELEASES, locale), locale, {
    title: t("title"),
    subtitle: t("intro"),
    version: (version) => t("version", { version }),
    kind: {
      new: t("kind.new"),
      improved: t("kind.improved"),
      fixed: t("kind.fixed"),
    },
  });

  return new Response(feed, {
    headers: {
      "Content-Type": `${ATOM_MEDIA_TYPE}; charset=utf-8`,
      "Cache-Control": CACHE_CONTROL,
    },
  });
}
