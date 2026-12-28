/**
 * The index of the help search as a static file, at
 * `/{locale}/help/search-index.json`, for the report form and the builder's
 * card search (I-64 slices 9 and 10). They fetch it on demand and search it in
 * the browser, so this route never learns what a player typed.
 *
 * The dot in the path keeps the middleware off it (`src/middleware.ts`
 * matcher): a signed-out player gets it, and next-intl does not rewrite it.
 */
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import type { RouteParams } from "@/lib/api/route-kit";
import { siteSearchIndex } from "@/lib/help/site-search-index";
import { isSupportedLocale } from "@/lib/seo/alternates";

/** Rendered at build and cached: the help changes only with a deploy. */
export const dynamic = "force-static";

/** Any other locale gets Next's own 404, without running the handler. */
export const dynamicParams = false;

/**
 * One file per served locale. The array is not `readonly`: `next build` checks
 * route exports and wants a mutable one.
 */
export function generateStaticParams(): { readonly locale: SupportedLocale }[] {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

/** GET /{locale}/help/search-index.json — the help centre, ready to search. */
export async function GET(
  _request: Request,
  { params }: RouteParams<"locale">
): Promise<Response> {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) return new Response(null, { status: 404 });

  return Response.json(await siteSearchIndex(locale), {
    // Data for a script. The articles are the pages to list.
    headers: { "X-Robots-Tag": "noindex" },
  });
}
