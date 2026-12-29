/**
 * The Auth.js settings the Edge middleware can run: JWT sessions, the sign-in
 * pages, the Google provider and the `authorized` callback that guards private
 * pages.
 *
 * API routes have no rule here: the middleware matcher skips `/api`, so each
 * route handler checks its own caller. `src/app/api/route-policy.test.ts` pins
 * both the matcher and every route's policy.
 *
 * `config.ts` spreads these settings and adds what needs Node. Server-only
 * because it holds the Google client secret; Next bundles middleware in a
 * server layer, where `server-only` resolves to an empty module.
 *
 * @module auth/edge-config
 */
import "server-only";
import type { Account, NextAuthConfig, Profile, User } from "next-auth";
import Google from "next-auth/providers/google";
import { verifiedAddressIn } from "./google-link/google-claim";
import { isPublicPagePath, stripLocalePrefix } from "./public-paths";
import {
  leakedHashMarkOf,
  markPasswordChangeDue,
} from "./leaked-passwords/password-change-due";
import { INACTIVITY_LIMIT_MS } from "./session-registry/session-lifetime";
import {
  keepSessionName,
  nameNewSession,
  sessionEnd,
} from "./session-registry/session-token";

/** What Auth.js knows of a sign-in when it issues the token. */
interface SignIn {
  readonly user: Pick<User, "email" | "leakedHashMark">;
  readonly account?: Account | null;
  readonly profile?: Profile;
}

/**
 * Whether this sign-in shows that the account's owner is there.
 *
 * An account can have a Google identity with another address. Before 2026-12-28
 * Auth.js linked any to the session that was open, without a proof, and nothing
 * tells those rows from the ones their owner linked since
 * (`google-link/link-google.ts`). So only the address the account was opened
 * with counts, once Google has verified it.
 */
function provesOwnership({ user, account, profile }: SignIn): boolean {
  if (account?.provider !== "google") return true;
  const address = verifiedAddressIn(profile);
  return address !== null && address === user.email?.toLowerCase();
}

/**
 * Edge-compatible auth config, run by the middleware and extended by config.ts.
 * Does NOT import Prisma or the password hashing (both are Node.js-only).
 * Credentials provider is omitted here; it runs server-side in config.ts.
 */
export const edgeAuthConfig = {
  // Explicit expiry rather than the library default: a token lives 7 days and
  // is issued again on use, so an abandoned one dies within the week. The
  // session itself lives in the registry, which the Edge runtime cannot read:
  // here a token only opens the page, never a player's data.
  session: {
    strategy: "jwt",
    maxAge: INACTIVITY_LIMIT_MS / 1000,
    updateAge: 24 * 60 * 60,
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/signin",
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: { params: { prompt: "select_account" } },
    }),
  ],
  callbacks: {
    jwt({ token, user, account, profile }) {
      // Only a sign-in has a user; a token issued again keeps its date.
      if (user) {
        token.id = user.id;
        if (provesOwnership({ user, account, profile })) {
          token.signedInAt = Date.now();
        }
        nameNewSession(token, Date.now());
        if (user.leakedHashMark !== undefined) {
          markPasswordChangeDue(token, user.leakedHashMark);
        }
      } else {
        keepSessionName(token);
      }
      return token;
    },
    session({ session, token }) {
      if (token?.id) {
        session.user.id = token.id as string;
      }
      if (typeof token?.signedInAt === "number") {
        session.signedInAt = token.signedInAt;
      }
      if (leakedHashMarkOf(token) !== undefined) {
        session.passwordChangeDue = true;
      }
      return { ...session, expires: sessionEnd(token, session.expires) };
    },
    authorized({ auth: session, request: { nextUrl } }) {
      if (
        process.env.PLAYWRIGHT_TEST === "1" &&
        process.env.NODE_ENV !== "production"
      ) {
        return true;
      }
      const isLoggedIn = !!session?.user;

      // Strip locale prefix so route matching works regardless of locale
      const pathname = stripLocalePrefix(nextUrl.pathname);

      // Public pages — always allow
      if (isPublicPagePath(pathname)) return true;

      // Static assets — always allow
      if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/favicon") ||
        pathname.includes(".")
      ) {
        return true;
      }

      // Signed out → `false`, which the middleware turns into a redirect to
      // the localized sign-in page
      return isLoggedIn;
    },
  },
} satisfies NextAuthConfig;
