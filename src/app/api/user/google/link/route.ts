/**
 * `POST /api/user/google/link`: sends the signed-in player to Google to link
 * their Google account (I-61 slice 10). The answers are in `link-handler.ts`.
 *
 * Identity context. Session only.
 *
 * @module api/user/google/link
 */
import { signIn } from "@/lib/auth/config";
import { linkTickets, now } from "@/lib/auth/google-link/google-link-ports";
import { pathAfterLink } from "@/lib/auth/google-link/link-outcome";
import { requireAuth } from "@/lib/auth/helpers";
import { proofSources } from "@/lib/auth/reauthentication/require-recent-proof";
import { checkRateLimit } from "@/lib/rate-limit";
import { linkGoogleHandler } from "./link-handler";

const handle = linkGoogleHandler({
  requireAuth,
  proof: proofSources,
  admit: (userId) => checkRateLimit("google-link", userId),
  // Sets the cookies of the round trip on this answer. The page to come back to
  // is Auth.js's fallback: every answer to a link names its own.
  prepareGoogle: async () =>
    String(
      await signIn("google", {
        redirect: false,
        redirectTo: pathAfterLink("failed"),
      })
    ),
  challenges: linkTickets,
  now,
});

/** POST /api/user/google/link */
export async function POST() {
  return handle();
}
