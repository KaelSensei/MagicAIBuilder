/**
 * What `GET /api/user/security` answers, for the route that writes it and the
 * page that reads it (I-61 slice 4).
 *
 * Identity context. Pure: both sides import it. The schemas are strict, so a
 * column added to a row cannot reach the browser unseen: neither the name of a
 * session nor that of a browser ever does, nor the key of a passkey.
 *
 * @module auth/account-security/security-contract
 */
import { z } from "zod";
import { SECURITY_EVENT_TYPES } from "@/lib/auth/security-log/security-log";
import { SIGN_IN_METHODS } from "@/lib/auth/session-registry/session-store";

const method = z.enum(SIGN_IN_METHODS).nullable();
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

const passkeySchema = z.strictObject({
  /** The row's id, which opens nothing. */
  id: z.string(),
  name: z.string(),
  /** Synced between the player's devices, as it said last. */
  backedUp: z.boolean(),
  createdAt: instant,
  /** Null until it signs in. */
  lastUsedAt: instant.nullable(),
});

const waysInSchema = z.strictObject({
  /** The oldest first. */
  passkeys: z.array(passkeySchema),
  hasPassword: z.boolean(),
  hasGoogle: z.boolean(),
});

const twoStepSchema = z.strictObject({
  isOn: z.boolean(),
  recoveryCodesLeft: z.number().int().min(0),
  /** Whether the server has its key: without it, no app can be added nor its codes checked. */
  isOffered: z.boolean(),
});

/** The whole answer. */
export const accountSecuritySchema = z.strictObject({
  /** The sessions that stand, this one first; null while they are not kept. */
  sessions: z.array(sessionSchema).nullable(),
  /** The latest events, the newest first; null while they are not kept. */
  events: z.array(eventSchema).nullable(),
  /** What opens the account; null while the site runs before its passkeys' table. */
  waysIn: waysInSchema.nullable(),
  /** Whether this address of the site takes passkeys (`relying-party.ts`). */
  passkeysOffered: z.boolean(),
  /** Two-step sign-in; null while the site runs before its tables. */
  twoStep: twoStepSchema.nullable(),
});

/** What the page shows. */
export type AccountSecurity = z.infer<typeof accountSecuritySchema>;

/** One session of the list. */
export type ListedSession = z.infer<typeof sessionSchema>;

/** What opens the account: its passkeys, and what else. */
export type ListedWaysIn = z.infer<typeof waysInSchema>;

/** One passkey of the list. */
export type ListedPasskey = z.infer<typeof passkeySchema>;

/** Two-step sign-in, as the page shows it. */
export type ListedTwoStep = z.infer<typeof twoStepSchema>;

/** One line of the log. */
export type ListedEvent = z.infer<typeof eventSchema>;

/** The most events one answer holds. */
export const EVENTS_SHOWN_AT_MOST = 100;

const recoveryCodes = z.array(z.string()).min(1);

/** What `POST /api/user/two-step` answers: the app to add, shown once. */
export const appToAddSchema = z.strictObject({
  /** For a player who types it. */
  key: z.string(),
  /** The dark squares of the QR code, as the `d` of an SVG path, and its size. */
  qr: z.strictObject({ size: z.number().int().min(1), path: z.string() }),
});

/** An app to add. */
export type AppToAdd = z.infer<typeof appToAddSchema>;

/** What `POST /api/user/two-step/confirm` answers. */
export const turnedOnSchema = z.strictObject({
  recoveryCodes,
  ended: z.number().int().min(0),
});

/** What `POST /api/user/recovery-codes` answers. */
export const newRecoveryCodesSchema = z.strictObject({ recoveryCodes });

/** What `POST /api/user/sessions/revoke-others`, `PUT /api/user/password`, `DELETE /api/user/passkeys/:id` and `DELETE /api/user/two-step` answer. */
export const endedSessionsSchema = z.strictObject({
  ended: z.number().int().min(0),
});
