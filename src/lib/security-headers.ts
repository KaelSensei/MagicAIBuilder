/**
 * HTTP security headers, built once and handed to `next.config.ts`.
 *
 * Kept out of the config file so the policy is unit-testable: a CSP that is
 * one host short breaks a feature silently in production, and the only place
 * that is cheap to catch is a test that names every host the browser needs.
 *
 * The script policy still carries `'unsafe-inline'`: Next.js hydrates through
 * inline scripts and removing it needs per-request nonces threaded through
 * middleware and the root layout. That is the next step, not this one — the
 * present policy already refuses any script from a third-party origin.
 *
 * @module security-headers
 */

export interface SecurityHeader {
  readonly key: string;
  readonly value: string;
}

export interface SecurityHeadersOptions {
  /** The dev server needs eval for fast refresh and has no TLS to pin. */
  readonly isDev: boolean;
}

/** Hosts the browser fetches from. Add here, then to the test, then ship. */
const CONNECT_HOSTS = [
  // Printing lookups run from the client (see useCardPrintings).
  "https://api.scryfall.com",
  // Sentry ingest, both regions.
  "https://*.ingest.sentry.io",
  "https://*.ingest.de.sentry.io",
  // @vercel/speed-insights
  "https://vitals.vercel-insights.com",
] as const;

const IMAGE_HOSTS = [
  "https://cards.scryfall.io",
  "https://svgs.scryfall.io",
  // Google OAuth avatars stored on User.image.
  "https://*.googleusercontent.com",
] as const;

/**
 * What a page may show in a frame: the site's own deck embed, in the dialog that gives its code,
 * and the players of a primer's videos, which load only after a press (I-36 requirement 4.6;
 * their addresses are built in `lib/community/primer-video-player.ts`).
 */
const FRAME_SOURCES = [
  "'self'",
  "https://www.youtube-nocookie.com",
  "https://player.twitch.tv",
] as const;

/**
 * Builds the Content-Security-Policy value.
 *
 * @param options - environment flags
 * @returns the policy, directives joined with `; `
 */
export function buildContentSecurityPolicy({ isDev }: SecurityHeadersOptions): string {
  const scriptSrc = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])];
  const directives: readonly string[] = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(" ")}`,
    // Tailwind and framer-motion both write inline styles.
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${IMAGE_HOSTS.join(" ")}`,
    // next/font self-hosts every face; data: covers icon fonts inlined by libraries.
    "font-src 'self' data:",
    `connect-src 'self' ${CONNECT_HOSTS.join(" ")}`,
    // Sentry Replay runs its compression worker from a blob: URL.
    "worker-src 'self' blob:",
    "media-src 'self'",
    `frame-src ${FRAME_SOURCES.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return directives.join("; ");
}

/**
 * Builds the full header list for every route.
 *
 * @param options - environment flags
 * @returns headers in the shape `next.config.ts` expects
 */
export function buildSecurityHeaders(options: SecurityHeadersOptions): readonly SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ];
  if (!options.isDev) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }
  return headers;
}

/** The headers of the pages one `source` pattern matches, as `next.config.ts` takes them. */
export interface SecurityHeaderRule {
  /** A Next.js route pattern; matched without regard to case. */
  readonly source: string;
  readonly headers: readonly SecurityHeader[];
}

/** Lets a page of any site load the response; a browser refuses it otherwise. */
const CROSS_ORIGIN_RESOURCE: SecurityHeader = {
  key: "Cross-Origin-Resource-Policy",
  value: "cross-origin",
};

/**
 * The one address another site may frame, `/embed/deck/{id}` (I-36
 * requirement 2.8), as a pattern the first two rules below are built from: a
 * page is under one or the other, never under both and never under neither.
 */
const DECK_EMBED_PATH = "embed/deck/[^/]+";

/**
 * The deck embed's own policy. It is a page of text and one inline style
 * sheet, so everything else is refused by the browser itself: a script, an
 * image, a font or a request to anyone, even if a deck's text ever got through
 * the escaping. That is also what keeps the embed free of tracking.
 */
const DECK_EMBED_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors *",
].join("; ");

/**
 * The deck embed's headers: every page's, with its own policy, open to pages
 * that isolate themselves (`Cross-Origin-Resource-Policy`), and without
 * `X-Frame-Options`, which has no value that lets any site frame a page.
 */
function buildDeckEmbedHeaders(
  options: SecurityHeadersOptions
): readonly SecurityHeader[] {
  return buildSecurityHeaders(options).flatMap((header) => {
    switch (header.key) {
      case "X-Frame-Options":
        return [];
      case "Content-Security-Policy":
        return [{ ...header, value: DECK_EMBED_CONTENT_SECURITY_POLICY }];
      case CROSS_ORIGIN_RESOURCE.key:
        return [CROSS_ORIGIN_RESOURCE];
      default:
        return [header];
    }
  });
}

/**
 * A public deck's social image, `/og/deck/{id}` (I-36 requirement 2.8), which
 * an article or a forum may show with a plain `<img>`. The route reads no
 * session and draws a private deck as a missing one, so another site's page
 * learns nothing from it.
 */
const DECK_IMAGE_PATH = "og/deck/[^/]+";

/**
 * The headers of every page: the deck embed's, then everyone else's, then the
 * one header the deck's image changes.
 *
 * The second pattern leaves the embed out instead of being overridden by the
 * first: Next.js lets a later rule replace a header, not remove one, and the
 * embed must not send `X-Frame-Options` at all. The image only replaces a
 * value, so it stays under the second rule and keeps the rest of its headers.
 *
 * @param options - environment flags
 * @returns the rules for `headers()` in `next.config.ts`
 */
export function buildSecurityHeaderRules(
  options: SecurityHeadersOptions
): readonly SecurityHeaderRule[] {
  return [
    {
      source: `/(${DECK_EMBED_PATH})`,
      headers: buildDeckEmbedHeaders(options),
    },
    {
      source: `/((?!${DECK_EMBED_PATH}/?$).*)`,
      headers: buildSecurityHeaders(options),
    },
    {
      source: `/(${DECK_IMAGE_PATH})`,
      headers: [CROSS_ORIGIN_RESOURCE],
    },
  ];
}
