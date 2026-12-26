import type { Metadata } from "next";
import {
  SUPPORTED_LOCALES,
  routing,
  type SupportedLocale,
} from "@/i18n/routing";
import { SITE_ORIGIN } from "@/lib/site-origin";
import { isOfferedIn } from "./index-policy";

/**
 * Canonical and hreflang URLs for the two served locales.
 *
 * English is served from the root and French behind a `/fr` prefix, so the same
 * page exists at two addresses. Nothing in the app told a search engine they
 * were the same page in two languages, which leaves it free to treat one as
 * duplicate content.
 *
 * These are deliberately **not** set on the locale layout. Metadata declared on
 * a layout is inherited by every page beneath it that does not override it, so
 * a canonical there would tell Google that every deck, profile and commander
 * page is really the homepage — a worse state than declaring nothing at all.
 * Each page supplies its own path instead.
 */

/**
 * Absolute origin for this deployment, without a trailing slash.
 *
 * Reads `NEXT_PUBLIC_BASE_URL` rather than `NEXT_PUBLIC_APP_URL`: the sitemap
 * and robots directives are built from the former, and a canonical that
 * disagreed with the sitemap would hand a crawler two different answers for the
 * same page. Unset or empty, the address is `SITE_ORIGIN`, where the site answers.
 *
 * **Never fall back to `VERCEL_URL` here.** That is the host of the deployment
 * that is running, a preview host on a preview deployment. This is the site's
 * public identity: a canonical, an hreflang or a sitemap entry pointing at a
 * preview would advertise URLs that disappear. (Server pages used to carry a
 * second origin helper that did fall back to `VERCEL_URL`, to call this app's
 * own API over HTTP; they read the database in-process now.)
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  const base =
    configured === undefined || configured === "" ? SITE_ORIGIN : configured;

  return withoutTrailingSlashes(base);
}

/**
 * `url` with every trailing slash removed.
 *
 * A loop rather than `replace(/\/+$/, "")`. That pattern backtracks: on a
 * string ending in many slashes the engine retries the run from each position
 * in turn, which is quadratic in the number of slashes (SonarCloud S8786). The
 * input is an environment variable rather than anything a visitor controls, so
 * this is not a live denial-of-service — but the loop is linear, obviously
 * correct, and costs nothing.
 */
function withoutTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url.charAt(end - 1) === "/") end--;
  return url.slice(0, end);
}

/**
 * The path a page lives at in a given locale.
 *
 * @param locale Served locale the URL is for.
 * @param path Locale-free path, starting with a slash (`/` for the home page).
 * @returns Root-relative path, prefixed for every locale except the default.
 */
export function localePath(locale: SupportedLocale, path: string): string {
  if (locale === routing.defaultLocale) return path;

  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/**
 * The hreflang set for one page: its path in each served locale it is offered
 * in (`isOfferedIn`), plus `x-default` pointing at the default locale.
 *
 * Page metadata and the sitemap both build from this, so they always declare
 * the same set. A sitemap that disagreed with the page's own
 * `<link rel="alternate">` tags would give a crawler two answers for one URL.
 *
 * @param path Locale-free path, starting with a slash.
 * @returns Hreflang code to root-relative path.
 */
export function hreflangPaths(path: string): Readonly<Record<string, string>> {
  const languages: Record<string, string> = {};

  for (const served of SUPPORTED_LOCALES) {
    if (isOfferedIn(served, path)) languages[served] = localePath(served, path);
  }

  // Dormant locales are absent on purpose: advertising a language that is not
  // routed sends a crawler to a redirect or a 404.
  languages["x-default"] = localePath(routing.defaultLocale, path);

  return languages;
}

/**
 * Canonical plus the page's hreflang set (see `hreflangPaths`).
 *
 * @param locale Locale the page is being rendered in.
 * @param path Locale-free path, starting with a slash.
 * @returns A `Metadata["alternates"]` value; resolved against `metadataBase`.
 */
export function buildAlternates(
  locale: SupportedLocale,
  path: string
): NonNullable<Metadata["alternates"]> {
  return {
    canonical: localePath(locale, path),
    languages: hreflangPaths(path),
  };
}

/**
 * Served locales as a set of plain strings.
 *
 * `SUPPORTED_LOCALES` is `readonly ["en", "fr"]`, so `.includes(value)` on a
 * `string` does not typecheck — which is why the check below was written as
 * `.some()` in the first place. Widening through a `Set<string>` satisfies both
 * the type checker and SonarCloud's S7765 without an `as`, and turns a scan
 * into a hash lookup.
 */
const SERVED_LOCALES: ReadonlySet<string> = new Set(SUPPORTED_LOCALES);

/** Narrows a raw route param to a served locale. */
export function isSupportedLocale(value: string): value is SupportedLocale {
  return SERVED_LOCALES.has(value);
}

/**
 * The served locale a raw `[locale]` route param stands for.
 *
 * Pages receive the segment as a plain string. An unrecognised value falls back
 * to the default locale rather than throwing: the middleware has already
 * rejected anything unroutable, and a metadata helper is the wrong place to
 * turn a stray param into a 500.
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @returns That locale when it is served, else the default locale.
 */
export function servedLocaleFor(localeParam: string): SupportedLocale {
  return isSupportedLocale(localeParam) ? localeParam : routing.defaultLocale;
}

/**
 * `buildAlternates` for a raw `[locale]` route param (see `servedLocaleFor`).
 *
 * @param localeParam The `[locale]` segment as the route supplies it.
 * @param path Locale-free path, starting with a slash.
 */
export function alternatesFor(
  localeParam: string,
  path: string
): NonNullable<Metadata["alternates"]> {
  return buildAlternates(servedLocaleFor(localeParam), path);
}
