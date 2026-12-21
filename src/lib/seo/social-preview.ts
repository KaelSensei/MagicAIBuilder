/**
 * The tags a chat app reads to preview a link: `openGraph` and `twitter`, whole
 * (I-46 requirements 2.1 and 2.2).
 *
 * Next.js replaces a layout's `openGraph` with the page's instead of merging the
 * two, so a page that sets only a title loses the site's image and type. Each
 * page therefore returns the complete set this module builds.
 *
 * @module seo/social-preview
 */
import type { Metadata } from "next";

/**
 * The site's name as a chat app prints it above the title (`og:site_name`, and
 * `provider_name` in oEmbed).
 */
export const SITE_NAME = "MagicAIBuilder";

/**
 * Discord trims a longer title or description itself, in the middle of a word
 * or of the author's name
 * (https://docs.discord.com/developers/link-previews/overview, as read for the
 * I-46 spec, 2026-11-09). Both limits count UTF-8 bytes, not characters.
 */
const TITLE_BYTES = 70;
const DESCRIPTION_BYTES = 350;

const ELLIPSIS = "…";

const utf8 = new TextEncoder();

/**
 * Splits text into what a reader sees as one character: a letter with its
 * accents, or an emoji with its joiners. The boundaries do not depend on the
 * language, so one segmenter serves every locale.
 */
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/**
 * What a chat app shows for a page with no image of its own. A PNG, rendered
 * from `og-image.svg`: Discord reads no SVG (I-46 requirement 2.4).
 */
export const SITE_PREVIEW_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
} as const;

/**
 * The site's icons. Next.js replaces a layout's `icons` with a page's instead
 * of merging them, so a page that adds a `<link>` through `icons.other` spreads
 * these first.
 */
export const SITE_ICONS = {
  icon: [
    { url: "/favicon.svg", type: "image/svg+xml" },
    { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
  ],
  apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
} satisfies Metadata["icons"];

/** The title of a preview, in parts, so that a cut knows what to keep. */
export interface PreviewTitle {
  /** What the page is about: a deck, a player or a commander. Cut first. */
  readonly name: string;
  /** Who made it. Kept whole unless it leaves the name no room at all. */
  readonly author?: string;
  /**
   * The title in the page's language, around the name and the author given.
   *
   * @param name The name, possibly cut.
   * @param author The author, possibly cut; "" when the title has none.
   */
  readonly phrase: (name: string, author: string) => string;
}

/** An image of a preview. Its size lets a chat app lay it out before it loads. */
export interface PreviewImage {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
}

/** What a page says about itself in a link preview. */
export interface SocialPreviewInput {
  readonly title: PreviewTitle;
  readonly description: string;
  /** The page's canonical address in its locale, from `localePath`. */
  readonly url: string;
  readonly image: PreviewImage;
}

function byteLength(text: string): number {
  return utf8.encode(text).length;
}

/**
 * `text` within a byte budget: unchanged when it fits, else its longest run of
 * whole graphemes that leaves room for the "…" it then ends in.
 *
 * @returns "…" alone when not even the first grapheme fits.
 */
export function cutToBytes(text: string, budget: number): string {
  if (byteLength(text) <= budget) return text;

  let room = budget - byteLength(ELLIPSIS);
  let end = 0;
  for (const { segment } of graphemes.segment(text)) {
    room -= byteLength(segment);
    if (room < 0) break;
    end += segment.length;
  }
  return text.slice(0, end).trimEnd() + ELLIPSIS;
}

/**
 * A title within `TITLE_BYTES`. The name is cut before the author, who keeps
 * their credit whole (I-46 requirement 2.2). Only an author so long that no
 * letter of the name would be left is cut too: the name then takes at most half
 * of the room, and the author the rest.
 */
function fitTitle({ name, author, phrase }: Required<PreviewTitle>): string {
  const title = phrase(name, author);
  if (byteLength(title) <= TITLE_BYTES) return title;

  const room = TITLE_BYTES - byteLength(phrase("", ""));
  const besideAuthor = cutToBytes(name, room - byteLength(author));
  if (besideAuthor !== ELLIPSIS) return phrase(besideAuthor, author);

  const halfName = cutToBytes(name, Math.floor(room / 2));
  return phrase(halfName, cutToBytes(author, room - byteLength(halfName)));
}

/** A description in parts, so that a cut knows what to keep. */
export interface PreviewDescription {
  /** The part cut first, such as a deck's commanders. */
  readonly lead: string;
  /**
   * The description in the page's language around the lead given.
   *
   * @param lead The lead, possibly cut.
   */
  readonly phrase: (lead: string) => string;
}

/**
 * A description within `DESCRIPTION_BYTES` that keeps its end whole: the lead
 * is cut first, so long names cannot push the facts after them out of the
 * preview. A phrase too long even with no lead is left for `socialPreview` to
 * cut at its end.
 *
 * @param description The lead and the phrase around it.
 * @returns The phrase around the lead, cut to fit when it does not.
 */
export function fitDescription({ lead, phrase }: PreviewDescription): string {
  const description = phrase(lead);
  if (byteLength(description) <= DESCRIPTION_BYTES) return description;

  const room = DESCRIPTION_BYTES - byteLength(phrase(""));
  return phrase(cutToBytes(lead, room));
}

/**
 * The complete link-preview metadata of one page.
 *
 * @param input The page's title, description, canonical address and image.
 *   Relative URLs resolve against the layout's `metadataBase`.
 * @returns `openGraph` and `twitter`, to spread into the page's metadata.
 */
export function socialPreview({
  title: { name, author = "", phrase },
  description,
  url,
  image,
}: SocialPreviewInput) {
  const shown = {
    title: fitTitle({ name, author, phrase }),
    description: cutToBytes(description, DESCRIPTION_BYTES),
    images: [image],
  };

  return {
    openGraph: { type: "website", siteName: SITE_NAME, url, ...shown },
    twitter: { card: "summary_large_image", ...shown },
  } as const satisfies Pick<Metadata, "openGraph" | "twitter">;
}
