import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
    /**
     * When the account's owner last signed in on this device, in milliseconds
     * since 1970. Absent from a session opened before 2026-12-26, or by a
     * Google identity whose address is not the account's.
     */
    signedInAt?: number;
  }
}
