import type { DefaultSession } from "next-auth";

declare module "next-auth" {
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
  }
}
