/**
 * Hands a text to the phone's share sheet where the browser offers one, and
 * to the clipboard everywhere else (I-50 requirement 5.4: "On phones, copy
 * uses the share sheet where the browser offers one"). Hands a page's link to
 * any browser's share sheet, with the same way back to the clipboard (I-08).
 *
 * Browser-only: reads `window.matchMedia` and `navigator`.
 *
 * @module lib/share-or-copy
 */

/** What became of the text: shared, copied, or the sheet closed with nothing sent. */
export type ShareOrCopyOutcome = "shared" | "copied" | "dismissed";

/** The text to hand over, and the title the share sheet shows with it. */
export interface ShareableText {
  readonly text: string;
  readonly title: string;
}

/**
 * A phone here is a coarse primary pointer (a finger) with a share sheet that
 * accepts this text. A desktop browser may expose `navigator.share` too, so
 * the pointer decides, not the API alone.
 */
function canUseShareSheet(data: ShareableText): boolean {
  if (typeof navigator.share !== "function") return false;
  if (!window.matchMedia("(pointer: coarse)").matches) return false;
  return navigator.canShare?.(data) !== false;
}

/** The player closed the sheet: `navigator.share` rejects with an `AbortError`. */
function isDismissal(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Opens the share sheet with `data`.
 *
 * @returns `null` when the sheet failed for another reason than the player
 *   closing it, so the caller copies instead
 */
async function openShareSheet(
  data: ShareData
): Promise<"shared" | "dismissed" | null> {
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    return isDismissal(error) ? "dismissed" : null;
  }
}

/** The link to hand over, and the title the share sheet shows with it. */
export interface ShareableLink {
  readonly url: string;
  readonly title: string;
}

/**
 * Shares a link through the browser's share sheet, on a computer too, or
 * copies it.
 *
 * @returns the outcome, as {@link shareOrCopy} reads it
 * @throws whatever `navigator.clipboard.writeText` throws.
 */
export async function shareLinkOrCopy(
  link: ShareableLink
): Promise<ShareOrCopyOutcome> {
  if (typeof navigator.share === "function") {
    const outcome = await openShareSheet(link);
    if (outcome) return outcome;
  }
  await navigator.clipboard.writeText(link.url);
  return "copied";
}

/**
 * Shares `data` through the phone's share sheet, or copies its text.
 *
 * @returns `"dismissed"` when the player closed the sheet (not an error),
 *   `"shared"` when the sheet took the text, `"copied"` when the text went to
 *   the clipboard, including after any other share failure.
 * @throws whatever `navigator.clipboard.writeText` throws.
 */
export async function shareOrCopy(
  data: ShareableText
): Promise<ShareOrCopyOutcome> {
  if (canUseShareSheet(data)) {
    const outcome = await openShareSheet(data);
    if (outcome) return outcome;
  }
  await navigator.clipboard.writeText(data.text);
  return "copied";
}
