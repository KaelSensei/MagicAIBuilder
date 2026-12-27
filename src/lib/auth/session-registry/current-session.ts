/**
 * Who is signed in: the only reader of the session for the site's own code
 * (I-61 requirement 1.2). `requireAuth` and every page or route that asks for
 * the viewer go through here.
 *
 * Identity context, server only. The cookie alone proves nothing: its session
 * can have been ended elsewhere and its account deleted, so both are read from
 * the database each time, in one statement. Nothing is kept from one request to
 * the next: a session that ends is refused at the very next one.
 *
 * `session-readers.test.ts` fails when another module reads the cookie.
 *
 * **When the database does not answer**, the session is neither accepted nor
 * ended, for as long as that lasts. The caller fails as it does for any other
 * read, and the browser keeps its cookie.
 *
 * @module auth/session-registry/current-session
 */
import "server-only";
import { cache } from "react";
import type { Session } from "next-auth";
import { auth } from "@/lib/auth/config";
import { isPasswordChangeDue } from "@/lib/auth/leaked-passwords/leaked-hash";
import { credentialsStore } from "@/lib/auth/reauthentication/prisma-credentials-store";
import { prisma } from "@/lib/db/prisma";
import { checkSession } from "./check-session";
import { SESSION_ACCOUNT_SELECT } from "./prisma-session-store";
import { sessionRegistry } from "./registry";
import type { SessionAccount } from "./session-store";

/** A session that stands. */
interface LiveSession {
  readonly user: SessionAccount;
  /** The session's name in the registry; undefined when nothing names it. */
  readonly sid: string | undefined;
  /**
   * When the owner last proved to be there, in milliseconds since 1970:
   * at the sign-in, or with their password since. Undefined when unknown.
   */
  readonly provenAt: number | undefined;
}

/** Who makes the request. */
export type CurrentSession =
  | (LiveSession & { readonly kind: "signed-in" })
  /**
   * They signed in with a leaked password, which is still the account's: this
   * session may change it and do nothing else (I-61 requirement 5.4).
   */
  | (LiveSession & { readonly kind: "password-change-due" })
  /** The browser holds no session. */
  | { readonly kind: "guest" }
  /** It holds one that no longer stands: ended, run out, or of a deleted account. */
  | { readonly kind: "ended" }
  /** The database did not answer: nothing says whether the session stands. */
  | { readonly kind: "unknown"; readonly cause: unknown };

/**
 * The request's session. A page and its metadata share one read: React keeps
 * the answer for the length of one render.
 *
 * It does not reject when the database fails. A page that catches a failure
 * must not wrap `auth()` in its `try`: that call is also how Next.js learns
 * that the page cannot be prerendered, by an error of its own.
 */
export const readCurrentSession = cache(async (): Promise<CurrentSession> => {
  const session = await auth();
  if (!session?.user) return { kind: "guest" };

  try {
    const live = await findLiveSession(session);
    if (live === null) return { kind: "ended" };
    const isDue = await isPasswordChangeDue(
      credentialsStore,
      live.user.id,
      session.leakedHashMark
    );
    return { ...live, kind: isDue ? "password-change-due" : "signed-in" };
  } catch (cause) {
    return { kind: "unknown", cause };
  }
});

/**
 * The signed-in player's id, or null for a visitor, for a session that has
 * ended and for one that waits for a change of password: a public page serves
 * them alike.
 *
 * @throws when the database does not answer
 */
export async function readViewerId(): Promise<string | null> {
  const current = await readCurrentSession();
  if (current.kind === "unknown") throw current.cause;
  return current.kind === "signed-in" ? current.user.id : null;
}

/** What a session that still stands says, or null. */
async function findLiveSession({
  user,
  registration,
  signedInAt,
}: Session): Promise<LiveSession | null> {
  if (!user.id) return null;

  // A token that names no session is not one Auth.js issued.
  if (registration === null) return null;
  // `auth()` always says which session it read (`session-token.ts`). A caller
  // that stands in for it, as the route tests do, may name an account only.
  if (registration === undefined) {
    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: SESSION_ACCOUNT_SELECT,
    });
    return (
      account && {
        user: account,
        sid: undefined,
        provenAt: signedInAt,
      }
    );
  }
  const standing = await checkSession(sessionRegistry, {
    userId: user.id,
    ...registration,
  });
  if (standing.kind === "over") return null;
  return {
    user: standing.account,
    sid: registration.sid,
    // The row knows of a password given since; without one, the token says when
    // the player signed in.
    provenAt:
      standing.kind === "registered"
        ? standing.record.reauthenticatedAt?.getTime()
        : signedInAt,
  };
}
