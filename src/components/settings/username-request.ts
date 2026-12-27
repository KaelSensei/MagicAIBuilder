/**
 * Asks `PATCH /api/user/username` to store a username, and turns the route's
 * answer into what Settings → Account shows.
 *
 * Browser only. The route's own `error` texts are English and never shown.
 *
 * @module components/settings/username-request
 */
import { isRecord } from "@/lib/guards";
import { retryAfterSeconds } from "./retry-after";

const USERNAME_ENDPOINT = "/api/user/username";

/** Why a username was not stored. */
export type UsernameRefusal = "taken" | "invalid" | "signed-out" | "failed";

/** What one request came to. A saved username is in the form it was stored. */
export type UsernameAnswer =
  | { readonly kind: "saved"; readonly username: string }
  | { readonly kind: "refused"; readonly reason: UsernameRefusal }
  | {
      readonly kind: "rate-limited";
      /** Seconds until the next try is allowed, or null when the answer does not say. */
      readonly retryAfterSeconds: number | null;
    };

/** HTTP 429 Too Many Requests, what the route answers past its limit. */
const TOO_MANY_REQUESTS = 429;

function refusalOf(status: number): UsernameRefusal {
  switch (status) {
    case 400:
      return "invalid";
    case 401:
      return "signed-out";
    case 409:
      return "taken";
    default:
      return "failed";
  }
}

/**
 * Requests the username once.
 *
 * Never throws: a network failure and an unreadable answer are `failed`.
 *
 * @param username - the username to store; the route puts it in lowercase
 */
export async function requestUsername(
  username: string
): Promise<UsernameAnswer> {
  try {
    const response = await fetch(USERNAME_ENDPOINT, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    if (response.status === TOO_MANY_REQUESTS) {
      return {
        kind: "rate-limited",
        retryAfterSeconds: retryAfterSeconds(response),
      };
    }
    if (!response.ok) {
      return { kind: "refused", reason: refusalOf(response.status) };
    }
    const body: unknown = await response.json();
    return isRecord(body) && typeof body.username === "string"
      ? { kind: "saved", username: body.username }
      : { kind: "refused", reason: "failed" };
  } catch {
    return { kind: "refused", reason: "failed" };
  }
}
