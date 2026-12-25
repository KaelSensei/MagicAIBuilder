/**
 * Asks the site who is signed in, for the offline copy (I-19 slice 4).
 *
 * `useSession` reads a lost connection as "signed out", which would delete the
 * copy at the very moment it is needed. Here only the site's own plain answer
 * counts: `null` for nobody, or an account with its end date. Anything else, a
 * failure, a timeout or the sign-in page of a shop's network, says nothing.
 *
 * @module offline/session-answer
 */
import { isRecord } from "@/lib/guards";
import { withRequestDeadline } from "@/lib/async/request-deadline";
import type { SessionAnswer } from "./access";

/** Auth.js's own route: `null`, or the session with its `expires` date. */
const SESSION_URL = "/api/auth/session";

/** A reader waits this long for a weak signal before the device decides alone. */
const DEADLINE_MS = 4_000;

/** Reads the body of a successful answer. */
function answerIn(body: unknown): SessionAnswer {
  if (body === null) return { kind: "signedOut" };
  if (!isRecord(body) || !isRecord(body.user)) return { kind: "unknown" };
  const accountId = body.user.id;
  const expiresAt = Date.parse(String(body.expires));
  if (typeof accountId !== "string" || Number.isNaN(expiresAt)) {
    return { kind: "unknown" };
  }
  return { kind: "signedIn", accountId, expiresAt };
}

/**
 * Asks once, and never throws.
 *
 * @param request - the browser's `fetch`
 * @param options.deadlineMs - how long to wait for an answer
 */
export async function readSessionAnswer(
  request: typeof fetch = fetch,
  { deadlineMs = DEADLINE_MS }: { readonly deadlineMs?: number } = {}
): Promise<SessionAnswer> {
  try {
    return await withRequestDeadline(async (signal) => {
      const response = await request(SESSION_URL, {
        cache: "no-store",
        signal,
      });
      return response.ok
        ? answerIn(await response.json())
        : { kind: "unknown" };
    }, deadlineMs);
  } catch {
    return { kind: "unknown" };
  }
}
