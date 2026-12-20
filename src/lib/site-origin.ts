/**
 * The address the product answers at.
 *
 * Shared, pure. One constant for everything that names the site to the outside: the `User-Agent`
 * of outgoing requests (`http.ts`) and, when no base URL is configured, the canonicals, the sitemap
 * and the link previews (`seo/alternates.ts`). Not responsible for a configured address: that is
 * `siteUrl()`.
 *
 * @module lib/site-origin
 */

/**
 * The production origin, without a trailing slash.
 *
 * It must be an address that resolves. Until 2026-12-20 `siteUrl()` fell back to
 * `magicaibuilder.com`, which nobody has registered (owner decision D-02), so every canonical,
 * sitemap entry and preview image of production led nowhere. When the owner registers a domain,
 * set `NEXT_PUBLIC_BASE_URL` on Vercel and change this constant.
 */
export const SITE_ORIGIN = "https://magic-ai-builder.vercel.app";
