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
import { isPublicPagePath, stripLocalePrefix } from "./public-paths";

/** What Auth.js knows of a sign-in when it issues the token. */
interface SignIn {
  readonly user: Pick<User, "email">;
  readonly account?: Account | null;
  readonly profile?: Profile;
}

/**
 * Whether this sign-in shows that the account's owner is there.
 *
 * Auth.js links a new Google identity to the account that is already signed in
 * (`handleLoginOrRegister` in @auth/core 0.41.3, read 2026-12-26). Whoever
 * holds the session could therefore sign in with a Google account of their
 * own, so only the address the account was opened with counts, once Google has
 * verified it.
 */
function provesOwnership({ user, account, profile }: SignIn): boolean {
  if (account?.provider !== "google") return true;
  return (
    profile?.email_verified === true &&
    typeof profile.email === "string" &&
    profile.email.toLowerCase() === user.email?.toLowerCase()
  );
}

/**
 * Edge-compatible auth config, run by the middleware and extended by config.ts.
 * Does NOT import Prisma or the password hashing (both are Node.js-only).
 * Credentials provider is omitted here; it runs server-side in config.ts.
 */
export const edgeAuthConfig = {
  // Explicit expiry rather than the library default: a session lives 7 days
  // and is re-issued on use once a day, so an active user stays signed in
  // while an abandoned token dies within the week.
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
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
      return session;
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
