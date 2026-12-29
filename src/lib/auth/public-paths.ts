import { SUPPORTED_LOCALES } from "@/i18n/routing";

/**
 * The pages a visitor can open without a session — the single list the edge
 * middleware and the NextAuth `authorized` callback both read.
 *
 * Each of them used to keep its own copy. The middleware lets a page through
 * when either copy names it, so a page missing from one list still worked and
 * nothing showed that the lists disagreed. The rules pages were missing from
 * both, and every signed-out visitor and crawler was sent to sign-in.
 *
 * API routes are not listed here, nor anywhere at the edge. The middleware
 * matcher excludes `/api`, so each route handler checks its own caller, and
 * `src/app/api/route-policy.test.ts` pins every route's policy.
 *
 * Edge runtime: this module must not import Node-only code.
 */

/** A served-locale segment (`/fr`, `/fr/…`) at the start of a pathname. */
const LOCALE_PREFIX_PATTERN = new RegExp(
  `^/(${SUPPORTED_LOCALES.join("|")})(?:/|$)`
);

/** Public pages, together with every page nested under them. */
const PUBLIC_PAGE_PREFIXES: readonly string[] = [
  "/auth/signin",
  "/auth/signup",
  "/auth/two-step", // the code of a sign-in that has no session yet (I-61 slice 9)
  "/share",
  "/wishlist", // a wanted list's gift page, opened by its link (I-56)
  "/deck", // public deck pages — /api/deck/[id] still 404s private decks
  "/u", // public profile pages
  "/commanders", // public deck discovery by commander
  "/rules", // Game Changers, banlist and Comprehensive Rules reference pages
  "/precons", // dated official precon lists, read only (I-17)
  "/help", // the help centre and the glossary, linked from both footers (I-64)
];

/** Public at exactly this path and nowhere below it. */
const PUBLIC_EXACT_PAGE_PATHS: ReadonlySet<string> = new Set([
  "/",
  "/builder/guest",
  "/methods", // how the figures are computed, linked from both footers (I-34 7.1)
  "/api-changelog",
  "/account-deleted", // where a deleted account's browser lands, signed out (I-38)
  "/report-problem", // open to anyone, linked from every page (I-52 requirement 2.4)
  "/install", // install help, linked from the landing page (I-40 slice 3)
  "/whats-new", // release notes, linked from both footers (I-52 slice 6)
]);

/**
 * Removes a served-locale prefix, so `/fr/deck/1` and `/deck/1` match the same
 * rule.
 *
 * @param pathname Request pathname, with or without a locale prefix.
 * @returns The pathname without its locale prefix.
 */
export function stripLocalePrefix(pathname: string): string {
  return pathname.replace(LOCALE_PREFIX_PATTERN, "/");
}

/**
 * Checks whether a pathname equals a prefix or is nested under it.
 * Segment-aware, so `/deck` never matches the protected `/decks` listing.
 *
 * @param pathname Locale-free request pathname.
 * @param prefix Route prefix.
 * @returns True when the pathname is the prefix or a child of it.
 */
function matchesPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Whether a page can be opened without a session.
 *
 * @param pathname Locale-free request pathname (see `stripLocalePrefix`).
 * @returns True when the page is public.
 */
export function isPublicPagePath(pathname: string): boolean {
  return (
    PUBLIC_EXACT_PAGE_PATHS.has(pathname) ||
    PUBLIC_PAGE_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix))
  );
}
