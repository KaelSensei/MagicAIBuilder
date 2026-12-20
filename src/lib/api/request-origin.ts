/**
 * The origin a request arrived on.
 *
 * Shared kernel, server, next to `route-kit.ts`. For an answer that must name the host the caller is
 * talking to, such as a link to copy. Not responsible for the site's public identity, the address
 * search engines and link previews read: that is `siteUrl()`.
 *
 * @module api/request-origin
 */

/**
 * Scheme and host, without a trailing slash.
 *
 * `x-forwarded-*` win when present because a proxy sets them and `request.url` then carries the
 * internal address. Vercel sets both itself, whatever the caller sends (checked on production on
 * 2026-12-20). Behind a proxy that passes a caller's own header through, the caller chooses this
 * value: do not store it.
 *
 * @param request - the request being answered
 */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto =
    request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
