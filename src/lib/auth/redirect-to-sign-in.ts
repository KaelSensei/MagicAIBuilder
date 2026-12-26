/**
 * Sends the reader of a private page to sign-in, and back to that page once
 * signed in.
 *
 * Identity context. For a server page to call when it finds no live account:
 * the middleware reads the token only, so it lets through a device whose
 * account was deleted from another one.
 *
 * @module auth/redirect-to-sign-in
 */
import "server-only";
import { getPathname, redirect } from "@/i18n/navigation";

/**
 * Ends the render with a redirect to the sign-in page. The auth forms open the
 * return address as it is, so it carries the locale's prefix.
 *
 * @param path - the private page's locale-free path, such as `/stats`
 * @param locale - the locale the page was asked for in
 */
export function redirectToSignIn(path: string, locale: string): never {
  const callbackUrl = getPathname({ href: path, locale });
  return redirect({
    href: { pathname: "/auth/signin", query: { callbackUrl } },
    locale,
  });
}
