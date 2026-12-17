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
import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import { isPublicPagePath, stripLocalePrefix } from "./public-paths";

/**
 * Edge-compatible auth config, run by the middleware and extended by config.ts.
 * Does NOT import Prisma or bcryptjs (both are Node.js-only).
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
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (token?.id) {
        session.user.id = token.id as string;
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
