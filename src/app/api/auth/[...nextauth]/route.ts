/**
 * Auth.js's own endpoints, with the session registry around the ones that open
 * a session (`auth-request.ts`), and the way back to the settings for a link to
 * Google that failed (`link-return.ts`).
 *
 * Identity context, HTTP edge.
 *
 * @module api/auth/[...nextauth]
 */
import { handlers } from "@/lib/auth/config";
import { linkTickets } from "@/lib/auth/google-link/google-link-ports";
import { spendTicket } from "@/lib/auth/google-link/link-google";
import { withGoogleLinkReturn } from "@/lib/auth/google-link/link-return";
import { withSessionRegistry } from "@/lib/auth/session-registry/auth-request";
import { readViewerId } from "@/lib/auth/session-registry/current-session";

const isSessionLive = async () => (await readViewerId()) !== null;

export const GET = withGoogleLinkReturn(
  withSessionRegistry(handlers.GET, isSessionLive),
  (state) => spendTicket(linkTickets, state)
);
export const POST = withSessionRegistry(handlers.POST, isSessionLive);
