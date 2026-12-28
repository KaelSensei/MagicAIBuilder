/**
 * Brings a player back to Settings → Security when the round trip to Google
 * they started there fails: they said no on Google's page, or Google did not
 * answer as agreed. Auth.js sends every failure to the sign-in page, which
 * means nothing to someone who is signed in.
 *
 * Identity context, HTTP edge.
 *
 * @module auth/google-link/link-return
 */
import type { AuthHandler } from "@/lib/auth/session-registry/auth-request";
import { pathAfterLink } from "./link-outcome";

const GOOGLE_CALLBACK = "/api/auth/callback/google";

/** What Google's address says when the person refuses (RFC 6749 section 4.1.2.1). */
const SAID_NO = "access_denied";

/** Whether Auth.js answers with an error, as `?error=` on the page it sends to. */
function isFailure(response: Response): boolean {
  const location = response.headers.get("location") ?? "";
  return URL.canParse(location) && new URL(location).searchParams.has("error");
}

/**
 * Wraps the handler of `/api/auth/*`.
 *
 * @param spend - takes the ticket of a round trip, and says whether it was
 *   asked for in Settings. When it rejects, Auth.js's own answer stays
 */
export function withGoogleLinkReturn(
  handler: AuthHandler,
  spend: (state: string) => Promise<boolean>
): AuthHandler {
  return async (request) => {
    const response = await handler(request);
    const { pathname, searchParams, origin } = request.nextUrl;
    const state = searchParams.get("state");
    if (pathname !== GOOGLE_CALLBACK || state === null) return response;
    if (!isFailure(response)) return response;
    if (!(await spend(state).catch(() => false))) return response;

    const outcome =
      searchParams.get("error") === SAID_NO ? "cancelled" : "failed";
    const headers = new Headers(response.headers);
    headers.set("location", `${origin}${pathAfterLink(outcome)}`);
    return new Response(null, { status: response.status, headers });
  };
}
