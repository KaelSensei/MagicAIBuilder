/**
 * What Auth.js asks about a sign-in with Google, in its own words: whether it
 * may go on, and what to do once it has. The decisions are `link-google.ts`'s.
 *
 * Identity context, HTTP edge, server only. A sign-in of any other kind passes
 * through untouched.
 *
 * @module auth/google-link/google-callbacks
 */
import "server-only";
import type { NextRequest } from "next/server";
import type { Account, Profile, Session, User } from "next-auth";
import { edgeAuthConfig } from "@/lib/auth/edge-config";
import { isSessionCookie } from "@/lib/auth/session-cookies";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import { googlePorts } from "./google-link-ports";
import {
  judgeGoogleAnswer,
  noteVerifiedSignIn,
  type GoogleVerdict,
} from "./link-google";
import { OTHER_GOOGLE_ACCOUNT, pathAfterLink } from "./link-outcome";

/** What Auth.js gives its `signIn` callback and event. */
interface SignIn {
  readonly user: User;
  readonly account?: Account | null;
  readonly profile?: Profile;
}

/** Reads the session cookie of the current request. */
type ReadSession = () => Promise<Session | null>;

/**
 * The session the request still holds: `auth-request.ts` took an ended one off
 * it.
 *
 * @throws when it holds one that names nobody: Auth.js could read it otherwise
 */
async function holderOf(
  request: NextRequest | undefined,
  readSession: ReadSession
): Promise<SessionKey | null> {
  const cookies = request?.cookies.getAll() ?? [];
  if (!cookies.some(({ name }) => isSessionCookie(name))) return null;
  const session = await readSession();
  if (!session?.user.id || !session.registration) {
    throw new Error("The session of the request cannot be read");
  }
  return { userId: session.user.id, sid: session.registration.sid };
}

/** Whether Auth.js goes on, or the address it sends the browser to instead. */
function afterVerdict(verdict: GoogleVerdict): true | string {
  switch (verdict.kind) {
    case "sign-in":
      return true;
    case "other-account":
      return `${edgeAuthConfig.pages.signIn}?error=${OTHER_GOOGLE_ACCOUNT}`;
    case "link":
      return pathAfterLink(verdict.outcome);
    default: {
      const unhandled: never = verdict;
      return unhandled;
    }
  }
}

/**
 * Answers Auth.js's `signIn` callback, which runs before it links or creates
 * anything.
 *
 * @throws when the session or the store cannot be read: Auth.js then refuses
 */
export async function admitGoogleSignIn(
  { user, account, profile }: SignIn,
  request: NextRequest | undefined,
  readSession: ReadSession
): Promise<true | string> {
  if (account?.provider !== "google") return true;
  const verdict = await judgeGoogleAnswer(googlePorts(request), {
    state: request?.nextUrl.searchParams.get("state") ?? null,
    holder: await holderOf(request, readSession),
    googleId: account.providerAccountId,
    profile,
    openedUserId: user.id,
  });
  return afterVerdict(verdict);
}

/** Notes, once the sign-in is done, the address Google vouches for. Never rejects. */
export async function afterGoogleSignIn(
  { user, account, profile }: SignIn,
  request: NextRequest | undefined
): Promise<void> {
  if (account?.provider !== "google" || !user.id) return;
  // The row Auth.js read for this sign-in: nothing to write, no query.
  if ("emailVerified" in user && user.emailVerified !== null) return;
  await noteVerifiedSignIn(googlePorts(request), user.id, profile);
}
