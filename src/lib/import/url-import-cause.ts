/**
 * What an error thrown by `importFromUrl` means for the player (I-10 AC-10-02).
 *
 * Server side: it reads the HTTP client's own errors. By type and status only, never by the
 * words of a message.
 *
 * @module import/url-import-cause
 */
import { BotChallengeError, HttpStatusError } from "@/lib/http";
import {
  MOXFIELD_REFUSED_CODE,
  MoxfieldRefusedError,
} from "./moxfield-refusal";
import {
  UrlImportError,
  type UrlImportFailureCode,
} from "./url-import-failure";

/** What a source's HTTP refusal says of the deck. */
function codeOfStatus(status: number): UrlImportFailureCode {
  switch (status) {
    case 401:
    case 403:
      return "deck_private";
    case 404:
    case 410:
      return "deck_not_found";
    default:
      return "source_unavailable";
  }
}

/**
 * Whether `fetch` itself failed: the request timed out (`httpGet` aborts it with a
 * `TimeoutError`), or no connection was made. Node reports the second as a `TypeError` that
 * carries the network error as its `cause`; a `TypeError` of our own code carries none.
 */
function isUnanswered(cause: unknown): boolean {
  if (cause instanceof TypeError) return cause.cause instanceof Error;
  return (
    typeof cause === "object" &&
    cause !== null &&
    "name" in cause &&
    cause.name === "TimeoutError"
  );
}

/**
 * The code of a failed import.
 *
 * @param cause - what `importFromUrl` threw
 * @returns the code; `import_failed` for anything unexpected
 */
export function urlImportFailureCode(cause: unknown): UrlImportFailureCode {
  if (cause instanceof UrlImportError) return cause.code;
  if (cause instanceof MoxfieldRefusedError) return MOXFIELD_REFUSED_CODE;
  if (cause instanceof BotChallengeError) return "source_blocked";
  if (cause instanceof HttpStatusError) return codeOfStatus(cause.status);
  return isUnanswered(cause) ? "source_unavailable" : "import_failed";
}
