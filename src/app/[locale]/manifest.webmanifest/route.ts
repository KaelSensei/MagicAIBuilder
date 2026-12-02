/**
 * The install manifest of a served locale, at `/{locale}/manifest.webmanifest`
 * (I-40 slice 1). The French layout links `/fr/manifest.webmanifest`; English
 * pages link `/manifest.webmanifest` (`src/app/manifest.webmanifest/route.ts`),
 * the unprefixed address that matches how English pages are served.
 *
 * The dot in the path keeps the middleware off it (`src/middleware.ts`
 * matcher), so next-intl never rewrites it and a signed-out visitor is never
 * sent to sign in.
 */
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import type { RouteParams } from "@/lib/api/route-kit";
import { webAppManifestResponse } from "@/lib/pwa/localized-web-app-manifest";
import { isSupportedLocale } from "@/lib/seo/alternates";

/** Rendered at build and cached: the text changes only with a deploy. */
export const dynamic = "force-static";

/**
 * Any locale `generateStaticParams` does not list gets Next's own 404,
 * without running the handler, so no request can make Next render and cache
 * a manifest address of its choosing.
 */
export const dynamicParams = false;

/**
 * The manifests rendered at build: one per served locale. A route handler
 * does not inherit the `[locale]` layout's `generateStaticParams`, so it
 * names them itself.
 *
 * The array is not `readonly`: `next build` checks route exports and wants
 * `any[] | Promise<any[]>` here; `tsc --noEmit` does not run that check.
 *
 * @returns one `locale` param per served locale
 */
export function generateStaticParams(): { readonly locale: SupportedLocale }[] {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }));
}

/**
 * Serve the manifest of the locale in the path.
 *
 * @param _request - unused; the locale comes from the path
 * @param context - the `[locale]` segment
 * @returns the manifest as `application/manifest+json`, or a 404 for a locale
 *   the product does not serve. With `dynamicParams = false` Next answers
 *   those itself; the guard stays because it narrows the param's type.
 */
export async function GET(
  _request: Request,
  { params }: RouteParams<"locale">
): Promise<Response> {
  const { locale } = await params;
  if (!isSupportedLocale(locale)) return new Response(null, { status: 404 });

  return webAppManifestResponse(locale);
}
