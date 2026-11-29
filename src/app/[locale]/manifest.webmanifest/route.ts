/**
 * The install manifest of a served locale, at `/{locale}/manifest.webmanifest`
 * (I-40 slice 1). The French layout links `/fr/manifest.webmanifest`; English
 * pages link Next's `/manifest.webmanifest` (`src/app/manifest.ts`), the
 * unprefixed address that matches how English pages are served.
 *
 * The dot in the path keeps the middleware off it (`src/middleware.ts`
 * matcher), so next-intl never rewrites it and a signed-out visitor is never
 * sent to sign in.
 */
import type { RouteParams } from "@/lib/api/route-kit";
import { localizedWebAppManifest } from "@/lib/pwa/localized-web-app-manifest";
import { isSupportedLocale } from "@/lib/seo/alternates";

/**
 * Rendered once per locale and cached, as Next renders `manifest.ts`: the
 * text changes only with a deploy.
 */
export const dynamic = "force-static";

/**
 * Serve the manifest of the locale in the path.
 *
 * @param _request - unused; the locale comes from the path
 * @param context - the `[locale]` segment
 * @returns the manifest as `application/manifest+json`, or a 404 for a locale
 *   the product does not serve
 */
export async function GET(
  _request: Request,
  { params }: RouteParams<"locale">
): Promise<Response> {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) return new Response(null, { status: 404 });

  return Response.json(await localizedWebAppManifest(locale), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
