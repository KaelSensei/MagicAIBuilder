/**
 * Removes what a player may paste by mistake into a problem report: e-mail
 * addresses, access tokens and long secrets (I-52 requirement 3.5).
 *
 * Pure. The form scrubs before it sends, so that "What will be sent" shows the
 * text as it leaves the browser; the server scrubs again before it stores,
 * because a request need not come from the form. Scrubbing twice changes
 * nothing. It finds shapes, not meanings: a short password in plain words
 * stays, so the form also asks players not to write one.
 *
 * @module bug-report/scrub-free-text
 */

/** What stands in place of a removed value. */
export const REMOVED = "[removed]";

/**
 * Characters PostgreSQL text refuses (NUL, half of a surrogate pair) or that
 * print nothing. Line breaks and tabs stay.
 */
const UNPRINTABLE = /[^\P{Cc}\n\t]|\p{Surrogate}/gu;

/** The repetitions are bounded, so a long text costs linear time. */
const EMAIL =
  /[^\s@<>()[\]"',;:]{1,64}@[\p{L}\d-]{1,63}(?:\.[\p{L}\d-]{1,63}){1,8}/gu;

/**
 * "Bearer" and its value. A value holds a digit or a symbol, or is longer than
 * any word: "Bearer of the Heavens" is a card.
 */
const BEARER =
  /\bbearer\s+(?:(?=[\w.~+/-]*[\d_~+/])[\w.~+/-]{8,}|[\w-]{20,})={0,2}/gi;

/** A JSON web token: base64url parts joined by dots, the first one a JSON object. */
const JSON_WEB_TOKEN = /\bey[\w-]{8,}\.[\w-]+(?:\.[\w-]*)?/g;

/**
 * The secret of a shared deck's or a wishlist's link, whatever its length, with what follows a `#`:
 * a giver's private link (`/wishlist/manage#…`) holds its key there.
 */
const SHARE_TOKEN = /(\/(?:share|wishlist)\/)[\w-]+(?:#[\w-]+)?/g;

const LONG_HEX = /(?<![a-z\d])[a-f\d]{24,}(?![a-z\d])/gi;

/**
 * A run long enough to be a secret: from 32 letters and digits, or from 40
 * characters of either base64 alphabet. A decklist's address stays under 40.
 */
const LONG_RUN = /(?:[\w+/-]{40,}|[A-Za-z\d]{32,})={0,2}/g;

/**
 * A piece of a run that reads as a word, a number or an identifier of the site
 * (at most 25 characters): addresses and card names are made of those.
 */
const READABLE_PIECE = /^(?:[A-Z]?[a-z]{0,31}|[A-Z]{1,15}|[a-z\d]{1,25})$/;

/** Whether a long run is a path or hyphenated words rather than a secret. */
function isReadable(run: string): boolean {
  return run.split(/[/_-]/).every((piece) => READABLE_PIECE.test(piece));
}

/**
 * The text without anything that looks like an address or a secret.
 *
 * @param text - what the player typed
 * @returns the text, with {@link REMOVED} in place of each value found
 */
export function scrubFreeText(text: string): string {
  return text
    .replace(UNPRINTABLE, "")
    .replace(EMAIL, REMOVED)
    .replace(BEARER, REMOVED)
    .replace(JSON_WEB_TOKEN, REMOVED)
    .replace(SHARE_TOKEN, `$1${REMOVED}`)
    .replace(LONG_HEX, REMOVED)
    .replace(LONG_RUN, (run) => (isReadable(run) ? run : REMOVED));
}
