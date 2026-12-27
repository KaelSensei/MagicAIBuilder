import createIntlMiddleware from "next-intl/middleware";
import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import type { NextAuthRequest } from "next-auth";
import { edgeAuthConfig } from "@/lib/auth/edge-config";
import {
  isOpenWhilePasswordChangeDue,
  PASSWORD_CHANGE_PATH,
} from "@/lib/auth/leaked-passwords/password-change-due";
import { isPublicPagePath, stripLocalePrefix } from "@/lib/auth/public-paths";
import { routing, SUPPORTED_LOCALES } from "@/i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

const { auth } = NextAuth(edgeAuthConfig);

/**
 * Determines whether a page can be accessed without an authenticated session.
 *
 * @param pathname Incoming request pathname.
 * @returns True when the page is public.
 */
function isPublicPage(pathname: string): boolean {
  return isPublicPagePath(stripLocalePrefix(pathname));
}

/**
 * Finds the locale prefix already present in a pathname.
 *
 * @param pathname Incoming request pathname.
 * @returns The explicit locale prefix, or the default locale when absent.
 */
function getRequestLocale(pathname: string) {
  return (
    SUPPORTED_LOCALES.find(
      (locale) =>
        pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
    ) ?? routing.defaultLocale
  );
}

/**
 * Sends the request to an auth page, which leads back to the page asked for.
 *
 * @param req Incoming request for another page.
 * @param page The auth page, without its locale.
 * @returns Redirect response to that page in the request's language.
 */
function redirectToAuthPage(req: NextRequest, page: string) {
  const authUrl = req.nextUrl.clone();
  authUrl.pathname = `/${getRequestLocale(req.nextUrl.pathname)}${page}`;
  // A path, not `href`: the auth forms follow only same-origin paths
  // (`sanitizeCallbackUrl`), so an absolute URL would land on /decks instead.
  authUrl.searchParams.set(
    "callbackUrl",
    `${req.nextUrl.pathname}${req.nextUrl.search}`
  );

  return NextResponse.redirect(authUrl);
}

/**
 * Applies the project NextAuth authorization callback and converts denial to a
 * localized sign-in redirect.
 *
 * @param req Incoming request augmented by NextAuth.
 * @returns The sign-in redirect when access is denied, otherwise undefined.
 */
function getAuthorizationResponse(req: NextAuthRequest) {
  const authorization = edgeAuthConfig.callbacks.authorized({
    auth: req.auth,
    request: req,
  });

  return authorization ? undefined : redirectToAuthPage(req, "/auth/signin");
}

/**
 * Composed middleware: public pages use next-intl directly, while protected
 * pages run through NextAuth before locale detection.
 *
 * @param req Incoming Next.js request.
 * @returns Middleware response for auth and locale handling.
 */
export default auth((req) => {
  // Public pages too: they would show the player as signed in while every call
  // of theirs is refused (I-61 requirement 5.4).
  if (
    req.auth?.passwordChangeDue &&
    !isOpenWhilePasswordChangeDue(stripLocalePrefix(req.nextUrl.pathname))
  ) {
    return redirectToAuthPage(req, PASSWORD_CHANGE_PATH);
  }

  if (isPublicPage(req.nextUrl.pathname)) return intlMiddleware(req);

  const authorizationResponse = getAuthorizationResponse(req);
  if (authorizationResponse) return authorizationResponse;

  return intlMiddleware(req);
});

export const config = {
  // Next.js statically parses matcher — rejects String.raw (TaggedTemplateExpression)
  // `og/` is the deck image: crawlers fetch it signed out, and next-intl would
  // rewrite it to a locale path no route answers. `/oembed` is the same, read by
  // chat apps; its `$` keeps the middleware on any page whose path goes on.
  // `embed/` holds Discord's component embed, fetched signed out the same way.
  // `api/` and `api$`, not `api`: `/api-changelog` is a page.
  // `offline/` is the page saved on devices (I-19): one static file per language.
  matcher: [
    "/((?!_next/static|_next/image|api/|api$|favicon|og-image|og/|embed/|offline/|oembed$|.*\\..*).*)", // NOSONAR
  ],
};
