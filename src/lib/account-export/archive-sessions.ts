/**
 * The account's sign-ins and its security log, for the account archive (I-38
 * requirement 7, I-61 requirement 10.3): the columns read, and what the archive
 * says of each.
 *
 * Identity context, pure. Two columns are never read: `sid`, which names the
 * session the player's cookie holds, and `deviceId`, a digest that means
 * nothing outside the server.
 *
 * @module account-export/archive-sessions
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

/** A session's exported columns. */
export const USER_SESSION = {
  method: true,
  browser: true,
  os: true,
  country: true,
  createdAt: true,
  lastSeenAt: true,
  reauthenticatedAt: true,
  absoluteExpiresAt: true,
  revokedAt: true,
  revokedReason: true,
} as const satisfies Prisma.UserSessionSelect;

/** One session as the reader returns it. */
export type UserSessionRow = Prisma.UserSessionGetPayload<{
  select: typeof USER_SESSION;
}>;

const instant = z.iso.datetime();

/** One sign-in on one browser. */
export const archivedSession = z.strictObject({
  /** "password", "google" or "passkey"; null for one opened before sessions were kept. */
  method: z.string().nullable(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  /** ISO 3166-1 alpha-2. */
  country: z.string().nullable(),
  createdAt: instant,
  /** To the hour. */
  lastSeenAt: instant,
  reauthenticatedAt: instant.nullable(),
  absoluteExpiresAt: instant,
  revokedAt: instant.nullable(),
  revokedReason: z.string().nullable(),
});

/** @returns the session as the archive publishes it */
export function sessionOf(
  row: UserSessionRow
): z.infer<typeof archivedSession> {
  return {
    method: row.method,
    browser: row.browser,
    os: row.os,
    country: row.country,
    createdAt: row.createdAt.toISOString(),
    lastSeenAt: row.lastSeenAt.toISOString(),
    reauthenticatedAt: row.reauthenticatedAt?.toISOString() ?? null,
    absoluteExpiresAt: row.absoluteExpiresAt.toISOString(),
    revokedAt: row.revokedAt?.toISOString() ?? null,
    revokedReason: row.revokedReason,
  };
}

/** A security event's exported columns: all it holds but its keys. */
export const SECURITY_EVENT = {
  type: true,
  method: true,
  browser: true,
  os: true,
  country: true,
  createdAt: true,
} as const satisfies Prisma.SecurityEventSelect;

/** One line of the log as the reader returns it. */
export type SecurityEventRow = Prisma.SecurityEventGetPayload<{
  select: typeof SECURITY_EVENT;
}>;

/** One line of the security log, kept 90 days. */
export const archivedSecurityEvent = z.strictObject({
  /** One of `SECURITY_EVENT_TYPES` (`security-log.ts`). */
  type: z.string(),
  /** Of a sign-in: "password", "google" or "passkey". */
  method: z.string().nullable(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  /** ISO 3166-1 alpha-2. */
  country: z.string().nullable(),
  createdAt: instant,
});

/** @returns the line as the archive publishes it */
export function securityEventOf(
  row: SecurityEventRow
): z.infer<typeof archivedSecurityEvent> {
  return { ...row, createdAt: row.createdAt.toISOString() };
}
