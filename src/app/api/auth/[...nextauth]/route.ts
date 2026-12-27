/**
 * Auth.js's own endpoints, with the session registry around the ones that open
 * a session (`auth-request.ts`).
 *
 * Identity context, HTTP edge.
 *
 * @module api/auth/[...nextauth]
 */
import { handlers } from "@/lib/auth/config";
import { withSessionRegistry } from "@/lib/auth/session-registry/auth-request";
import { readViewerId } from "@/lib/auth/session-registry/current-session";

const isSessionLive = async () => (await readViewerId()) !== null;

export const GET = withSessionRegistry(handlers.GET, isSessionLive);
export const POST = withSessionRegistry(handlers.POST, isSessionLive);
