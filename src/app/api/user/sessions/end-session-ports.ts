/**
 * The handlers' ports wired to the app: one place for the two routes.
 *
 * @module api/user/sessions/end-session-ports
 */
import "server-only";
import { requireAuth } from "@/lib/auth/helpers";
import { credentialsStore } from "@/lib/auth/reauthentication/prisma-credentials-store";
import { sessionStore } from "@/lib/auth/session-registry/prisma-session-store";
import type { EndSessionPorts } from "./end-session-handlers";

/** What ends sessions in PostgreSQL. */
export const endSessionPorts: EndSessionPorts = {
  requireAuth,
  credentials: credentialsStore,
  sessions: sessionStore,
  now: () => new Date(),
};
