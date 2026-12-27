/**
 * What `GET /api/user/security` answers, for the route that writes it and the
 * page that reads it (I-61 slice 4).
 *
 * Identity context. Pure: both sides import it. The schemas are strict, so a
 * column added to a row cannot reach the browser unseen: neither the name of a
 * session nor that of a browser ever does.
 *
 * @module auth/account-security/security-contract
 */
import { z } from "zod";
import { SECURITY_EVENT_TYPES } from "@/lib/auth/security-log/security-log";

const method = z.enum(["password", "google"]).nullable();
const instant = z.iso.datetime();

/** Where a session is, as far as it is known. Null is unknown. */
const place = {
  browser: z.string().nullable(),
  os: z.string().nullable(),
  /** ISO 3166-1 alpha-2. Nothing finer is known. */
  country: z.string().nullable(),
};

const sessionSchema = z.strictObject({
  id: z.string(),
  isCurrent: z.boolean(),
  /** Null for a session from before sessions were kept. */
  method,
  ...place,
  createdAt: instant,
  /** To the hour. */
  lastSeenAt: instant,
});

const eventSchema = z.strictObject({
  type: z.enum(SECURITY_EVENT_TYPES),
  method,
  ...place,
  at: instant,
});

/** The whole answer. */
export const accountSecuritySchema = z.strictObject({
  /** The sessions that stand, this one first; null while they are not kept. */
  sessions: z.array(sessionSchema).nullable(),
  /** The latest events, the newest first; null while they are not kept. */
  events: z.array(eventSchema).nullable(),
});

/** What the page shows. */
export type AccountSecurity = z.infer<typeof accountSecuritySchema>;

/** One session of the list. */
export type ListedSession = z.infer<typeof sessionSchema>;

/** One line of the log. */
export type ListedEvent = z.infer<typeof eventSchema>;

/** The most events one answer holds. */
export const EVENTS_SHOWN_AT_MOST = 100;

/** What `POST /api/user/sessions/revoke-others` and `PUT /api/user/password` answer. */
export const endedSessionsSchema = z.strictObject({
  ended: z.number().int().min(0),
});
