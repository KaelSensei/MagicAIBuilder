import type { DefaultSession } from "next-auth";
import type { FirstStep } from "./two-step/pending-sign-in";

declare module "next-auth" {
  interface User {
    /** Set by a sign-in with a leaked password (`leaked-passwords/leaked-hash.ts`). */
    leakedHashMark?: string;
    /** Set by the second step of a sign-in: how the first one was made. */
    firstStep?: FirstStep;
  }
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
    /**
     * When the account's owner last signed in on this device, in milliseconds
     * since 1970. Absent from a session opened before 2026-12-26, or by a
     * Google identity whose address is not the account's. A password given
     * again since is on the session's row only (`CurrentSession.provenAt`).
     */
    signedInAt?: number;
    /**
     * Which row of the session registry stands for this session. Only the
     * server's `auth()` tells it; `/api/auth/session` never sends it. Null when
     * the token names no session, which is then refused.
     */
    registration?: {
      sid: string;
      unregisteredUntil?: number;
    } | null;
    /**
     * The player signed in with a leaked password: the session opens the change
     * of password only (I-61 requirement 5.4).
     */
    passwordChangeDue?: true;
    /** The hash that has to go. Like `registration`, only the server's `auth()` tells it. */
    leakedHashMark?: string;
  }
}
