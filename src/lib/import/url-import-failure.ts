/**
 * Why a deck could not be imported from its address, as a code the import route answers and the
 * dialog words in the player's language (I-10 AC-10-02).
 *
 * Kept free of any fetch code, as `moxfield-refusal.ts` is: the dialog reads a route's answer
 * with it. What a thrown error means is `url-import-cause.ts`'s, on the server.
 *
 * @module import/url-import-failure
 */
import { MOXFIELD_REFUSED_CODE } from "./moxfield-refusal";

/** Every value of the `code` field of a failed import. */
const FAILURE_CODES = [
  "source_not_recognised",
  "deck_not_found",
  "deck_private",
  "no_cards",
  /** The source answers automated requests with a challenge page. */
  "source_blocked",
  /** The source failed, timed out or could not be reached. */
  "source_unavailable",
  MOXFIELD_REFUSED_CODE,
  /** Our own fault, or an answer the importer cannot read. */
  "import_failed",
] as const;

/** The `code` a failed `POST /api/import/url` answers. */
export type UrlImportFailureCode = (typeof FAILURE_CODES)[number];

/** An importer's own refusal, with its code; a source's HTTP refusal is an `HttpStatusError`. */
export class UrlImportError extends Error {
  override readonly name = "UrlImportError";
  readonly code: UrlImportFailureCode;

  /**
   * @param code - why the deck cannot be imported
   * @param message - the same in English, for the API's `error` field and the log
   */
  constructor(code: UrlImportFailureCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** Every failure the dialog explains: the route's codes, and what only the browser sees. */
export type UrlImportFailure =
  | UrlImportFailureCode
  /** Too many imports in a minute from this address (429). */
  | "rate_limited"
  /** The route refused the request itself (400): the address is over its length limit. */
  | "invalid_address"
  /** Our own server did not answer. */
  | "no_answer";

/**
 * Reads the import route's answer to a failed import.
 *
 * @param status - the answer's HTTP status
 * @param body - its parsed JSON body, or undefined when it has none
 * @returns the failure; `import_failed` when the answer names none this version knows
 */
export function readUrlImportFailure(
  status: number,
  body: unknown
): UrlImportFailure {
  if (status === 429) return "rate_limited";
  if (status === 400) return "invalid_address";
  if (typeof body !== "object" || body === null || !("code" in body)) {
    return "import_failed";
  }
  return FAILURE_CODES.find((code) => code === body.code) ?? "import_failed";
}
