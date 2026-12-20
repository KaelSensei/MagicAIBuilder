/**
 * The addresses of oEmbed (I-46 requirement 2.7): the link a page carries to
 * `/oembed`, and which page of this site a request to `/oembed` names.
 *
 * oEmbed lets a chat app ask a site who made the page someone linked
 * (https://oembed.com/, read 2026-12-20). The app sends the page's address; only
 * a deck page and a profile page have an author to name.
 *
 * Pure: whether the deck is public, or the profile exists, is for the caller to
 * look up.
 *
 * @module seo/oembed
 */
import type { Metadata } from "next";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { isUsername } from "@/lib/social/public-profile";
import { servedLocaleFor, siteUrl } from "./alternates";

/** A page with an author to name, and the language it is served in. */
export type OembedTarget = { readonly locale: SupportedLocale } & (
  | { readonly kind: "deck"; readonly id: string }
  | { readonly kind: "profile"; readonly username: string }
);

/** The longest address a link preview may carry (I-46 requirement 2.2). */
const MAX_ADDRESS_LENGTH = 2_048;

/**
 * An optional served-locale prefix, then `/deck/{id}` or `/u/{username}`.
 *
 * Deck ids are cuids, of letters and digits; `_` and `-` pass too, and an id the
 * database does not hold finds nothing. The deck routes read at most 50
 * characters.
 */
const PAGE_PATH = new RegExp(
  `^(?:/(?<prefix>${SUPPORTED_LOCALES.join("|")}))?` +
    String.raw`/(?:deck/(?<id>[\w-]{1,50})|u/(?<username>[^/]+))/?$`
);

/**
 * The link by which a chat app finds a page's oEmbed ("Discovery", section 4 of
 * the specification).
 *
 * Next.js replaces a nested metadata object instead of merging it, so spread
 * this into the page's own `alternates`, beside its canonical and languages:
 * `alternates: { ...alternatesFor(locale, path), types: oembedLink(url) }`.
 *
 * @param path The page's address in its locale, from `localePath`.
 * @returns A `Metadata["alternates"]["types"]` value, resolved against
 *   `metadataBase`.
 */
export function oembedLink(path: string) {
  const query = new URLSearchParams({ url: siteUrl() + path, format: "json" });
  return {
    "application/json+oembed": `/oembed?${query}`,
  } satisfies NonNullable<Metadata["alternates"]>["types"];
}

/**
 * The address as a URL of this site, or null for any other text.
 *
 * Credentials are refused although the origin ignores them: no page of this
 * site is ever linked with a user name in front of its host.
 */
function ownUrl(address: string): URL | null {
  if (address.length > MAX_ADDRESS_LENGTH || !URL.canParse(address)) {
    return null;
  }
  const url = new URL(address);
  const hasCredentials = url.username !== "" || url.password !== "";
  const isOwn = url.origin === new URL(siteUrl()).origin;
  return isOwn && !hasCredentials ? url : null;
}

/**
 * The page an oEmbed `url` names.
 *
 * @param address The `url` parameter as received, unchecked; null when missing.
 * @returns The page, or null when the address names no page with an author: one
 *   of another origin, a share or builder link, or anything malformed.
 */
export function parseOembedUrl(address: string | null): OembedTarget | null {
  const url = address === null ? null : ownUrl(address);
  if (url === null) return null;

  const {
    prefix = "",
    id,
    username,
  } = PAGE_PATH.exec(url.pathname)?.groups ?? {};
  const locale = servedLocaleFor(prefix);
  if (id !== undefined) return { kind: "deck", locale, id };
  if (username !== undefined && isUsername(username)) {
    return { kind: "profile", locale, username };
  }
  return null;
}
