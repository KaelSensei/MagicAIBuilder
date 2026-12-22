/**
 * Why a community write did not go through, as far as the player needs to know: sent too fast
 * (I-38 requirement 5.3), or anything else.
 *
 * Community context (client side), pure. `WriteFailureLine` words it.
 *
 * @module community/write-failure
 */
import { CommunityApiError } from "@/lib/community/community-client-errors";

/** `rate-limited` passes by waiting a minute; `failed` is every other refusal or error. */
export type WriteFailure = "rate-limited" | "failed";

/** HTTP 429 Too Many Requests, what a community route answers past its limit. */
const TOO_MANY_REQUESTS = 429;

/**
 * Reads the failure of a community write.
 *
 * @param error - what a function of `community-client.ts` rejected with
 */
export function writeFailureOf(error: unknown): WriteFailure {
  return error instanceof CommunityApiError &&
    error.status === TOO_MANY_REQUESTS
    ? "rate-limited"
    : "failed";
}
