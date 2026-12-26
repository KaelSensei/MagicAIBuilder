/**
 * The code a player pastes in a blog or an article to show their deck there
 * (I-36 requirement 2.1).
 *
 * Community context, pure.
 *
 * @module embed/embed-snippet
 */
import { safeHtml } from "@/lib/text/html-template";

/**
 * What the frame may do on the page that hosts it. It can open the deck's page
 * in a normal tab, and nothing else: without `allow-same-origin` it has an
 * origin of its own, so no cookie or storage of ours is in its reach.
 * `allow-scripts` changes nothing today, as the page has no script and its
 * policy refuses any; it is there so that code already pasted keeps working
 * with the height script of slice 5.
 */
export const EMBED_SANDBOX =
  "allow-scripts allow-popups allow-popups-to-escape-sandbox";

/** The height of the frame, in pixels: a header, some twenty lines and the link. */
const EMBED_HEIGHT = 480;

/** What the code says of the deck. */
interface EmbedSnippetSource {
  /** The embed's absolute address. */
  readonly src: string;
  /** Names the frame to a screen reader; may hold any player text. */
  readonly title: string;
}

/**
 * Writes the code to paste.
 *
 * @param source - the embed's address and the frame's name
 * @returns one `<iframe>` element, its attributes escaped
 */
export function embedSnippet({ src, title }: EmbedSnippetSource): string {
  return safeHtml`<iframe src="${src}" title="${title}" width="100%" height="${EMBED_HEIGHT}" style="border:0" loading="lazy" sandbox="${EMBED_SANDBOX}"></iframe>`.toString();
}
