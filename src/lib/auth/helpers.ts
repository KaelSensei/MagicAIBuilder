/**
 * Session guards for route handlers: `requireAuth` (a signed-in user whose
 * session and account still stand) and `requireDeckOwner` (that user owns the deck).
 *
 * Each returns either its value or a ready `NextResponse` (401, 403 or 404)
 * for the handler to return. Outside production, `PLAYWRIGHT_TEST=1` signs an
 * anonymous caller in as a fixed test user. Bearer keys of the public API are
 * checked in `lib/api/authenticate.ts`, never here.
 *
 * @module auth/helpers
 */
import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import {
  readCurrentSession,
  type CurrentSession,
} from "./session-registry/current-session";
import { SESSION_ACCOUNT_SELECT } from "./session-registry/prisma-session-store";

/** Session with guaranteed user.id */
export interface AuthenticatedSession {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    createdAt: Date;
    onboardingDone: boolean;
  };
  /** The session's name in the registry. A secret of the server's: never in an answer. */
  sid?: string;
  /** When the owner last proved to be there, in milliseconds since 1970; see `CurrentSession`. */
  provenAt?: number;
}

/** The identity the Playwright bypass signs an anonymous caller in as. */
const PLAYWRIGHT_USER = {
  email: "playwright@test.local",
  name: "Playwright",
  image: null,
} as const;

/**
 * Find or create the Playwright user. The test bypass is the only caller that
 * may create a user per request: it has no sign-in, so no adapter wrote the row.
 *
 * @returns the Playwright user, or null when it cannot be read back
 */
async function provisionPlaywrightUser(): Promise<
  AuthenticatedSession["user"] | null
> {
  try {
    return await prisma.user.upsert({
      where: { email: PLAYWRIGHT_USER.email },
      update: {},
      create: PLAYWRIGHT_USER,
      select: SESSION_ACCOUNT_SELECT,
    });
  } catch (error) {
    // Prisma's upsert is a read-then-write, not an atomic INSERT ... ON
    // CONFLICT, so concurrent callers for the same email all miss and all
    // insert. Losing that race is expected, not a failure: read the row the
    // winner just wrote.
    if (!isUniqueViolation(error)) {
      throw error;
    }

    return prisma.user.findUnique({
      where: { email: PLAYWRIGHT_USER.email },
      select: SESSION_ACCOUNT_SELECT,
    });
  }
}

/** The session, or the answer that refuses the caller. */
type AuthOutcome =
  | { session: AuthenticatedSession; error?: never }
  | { session?: never; error: NextResponse };

/**
 * Get authenticated session or return a 401 response.
 * Use in API route handlers that require authentication.
 *
 * @returns Either the session or a NextResponse: 401 without one, 403 while the
 *   player has a leaked password to change (I-61 requirement 5.4)
 * @throws when the database does not answer: never a 401, which would tell a
 *   signed-in player to sign in again
 */
export async function requireAuth(): Promise<AuthOutcome> {
  const current = await readCurrentSession();
  if (current.kind === "password-change-due") {
    return {
      error: NextResponse.json(
        {
          error: "Change your password first",
          reason: "password-change-required",
        },
        { status: 403 }
      ),
    };
  }
  return sessionOrRefusal(current);
}

/**
 * {@link requireAuth} for the change of password itself, the one call open to a
 * session that waits for it. No other route may use it.
 */
export async function requireAuthToChangePassword(): Promise<AuthOutcome> {
  const current = await readCurrentSession();
  return sessionOrRefusal(
    current.kind === "password-change-due"
      ? { ...current, kind: "signed-in" }
      : current
  );
}

async function sessionOrRefusal(
  current: Exclude<CurrentSession, { kind: "password-change-due" }>
): Promise<AuthOutcome> {
  if (current.kind === "signed-in") {
    const { user, sid, provenAt } = current;
    return { session: { user, sid, provenAt } };
  }
  if (current.kind === "unknown") throw current.cause;

  // Only for a browser without a session: one whose session has ended is
  // refused in the test mode too.
  const isTestBypass =
    process.env.PLAYWRIGHT_TEST === "1" &&
    process.env.NODE_ENV !== "production";
  if (isTestBypass && current.kind === "guest") {
    const user = await provisionPlaywrightUser();
    if (user) return { session: { user } };
  }

  // The session's row and account are read again on every request
  // (`current-session.ts`). A token whose account is gone is never healed by
  // creating the user again from its email: that brought deleted accounts back.
  return {
    error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  };
}

/**
 * Load a deck and verify the current user owns it.
 * Returns 401 if not authenticated, 404 if not found, 403 if not owner.
 *
 * @param deckId - The deck ID to verify ownership for
 * @returns The userId + deck, or an error response
 */
export async function requireDeckOwner(
  deckId: string
): Promise<
  | {
      userId: string;
      deck: { id: string; userId: string | null };
      error?: never;
    }
  | { userId?: never; deck?: never; error: NextResponse }
> {
  const result = await requireAuth();
  if (result.error) return result;

  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { id: true, userId: true },
  });

  const owned = ownedDeck(deck, result.session.user.id);
  if (owned.error) return owned;
  return { userId: result.session.user.id, deck: owned.deck };
}

/**
 * The ownership verdict on a deck row a handler already read: the row when
 * `userId` owns it, else 404 (no row) or 403. A handler that needs more of the
 * deck than {@link requireDeckOwner} selects reads it in the same query as the
 * ownership check and judges it here.
 *
 * @param deck - The deck row, `null` when no deck has the id
 * @param userId - The signed-in user's id, from {@link requireAuth}
 * @returns The row, or the response to return
 */
export function ownedDeck<Deck extends { readonly userId: string | null }>(
  deck: Deck | null,
  userId: string
): { deck: Deck; error?: never } | { deck?: never; error: NextResponse } {
  if (!deck) {
    return {
      error: NextResponse.json({ error: "Deck not found" }, { status: 404 }),
    };
  }

  // Only the owner may access a deck; ownerless (legacy) decks are denied
  if (deck.userId !== userId) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { deck };
}
