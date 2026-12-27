/**
 * The session registry as the server uses it: the store, the clock and the log
 * wired together.
 *
 * Identity context, server only.
 *
 * @module auth/session-registry/registry
 */
import "server-only";
import { securityLog } from "@/lib/auth/security-log/prisma-security-log";
import { logger } from "@/lib/logger";
import type { SessionRegistryPorts } from "./check-session";
import { sessionStore } from "./prisma-session-store";

/** The ports every caller of the registry shares. */
export const sessionRegistry: SessionRegistryPorts = {
  store: sessionStore,
  log: securityLog,
  now: () => new Date(),
  // Only the error's class: a database error can quote the values of its query.
  onFailure: (action, error) =>
    logger.warn("The session registry failed", "auth/session-registry", {
      action,
      error: error instanceof Error ? error.name : "unknown",
    }),
};
