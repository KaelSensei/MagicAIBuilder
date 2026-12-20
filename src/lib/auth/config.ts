/**
 * The Auth.js instance for the Node runtime: `auth`, `signIn`, `signOut` and
 * the `/api/auth/*` route `handlers`.
 *
 * It extends `edge-config.ts`, which the middleware runs, with what the Edge
 * runtime cannot load: the Prisma adapter and the bcryptjs password check of
 * the credentials provider. It also holds the Google client secret.
 *
 * Password attempts are limited per client IP and per email. An attempt whose
 * request names no client IP has only the limit per email: all such attempts
 * would otherwise share one counter. Vercel always sends the IP. Without a
 * proxy, Next's own server fills `x-forwarded-for` with the socket's address,
 * so local runs and the E2E gate count under the loopback address.
 *
 * @module auth/config
 */
import "server-only";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { edgeAuthConfig } from "./edge-config";
import { DUMMY_PASSWORD_HASH } from "./password-hash";
import { isNonEmptyString } from "@/lib/guards";
import {
  checkRateLimit,
  getClientIp,
  UNKNOWN_CLIENT_IP,
} from "@/lib/rate-limit";

const LOGIN_RATE_LIMIT = 10; // max login attempts per email (successful or not)
const LOGIN_RATE_WINDOW = 15 * 60_000; // 15 minutes, for both login limits

/**
 * Max login attempts from one client IP per {@link LOGIN_RATE_WINDOW}, all
 * addresses together (I-61 requirement 8.2). The players of one shop or school
 * share an IP, so it stays well above what one person needs.
 */
const LOGIN_IP_RATE_LIMIT = 50;

/**
 * Counts one password attempt and says whether it may go on.
 *
 * The IP is checked first: an attempt it refuses is not counted against the
 * address, so a client past its own limit cannot lock a player out.
 */
function isAttemptAllowed(email: string, request: Request): boolean {
  const ip = getClientIp(request);
  const isIpAllowed =
    ip === UNKNOWN_CLIENT_IP ||
    checkRateLimit(`login-ip:${ip}`, LOGIN_IP_RATE_LIMIT, LOGIN_RATE_WINDOW)
      .allowed;

  return (
    isIpAllowed &&
    checkRateLimit(`login:${email}`, LOGIN_RATE_LIMIT, LOGIN_RATE_WINDOW)
      .allowed
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...edgeAuthConfig,
  adapter: PrismaAdapter(prisma),
  providers: [
    // No `allowDangerousEmailAccountLinking`: password sign-up does not verify
    // the email, so linking by email would attach a Google identity to a row
    // anyone could have registered first. Auth.js instead refuses with
    // `OAuthAccountNotLinked`, which the sign-in page explains.
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: { params: { prompt: "select_account" } },
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const typedEmail = credentials?.email;
        const password = credentials?.password;
        // The form sends text. Anything else is refused, never turned into text.
        if (!isNonEmptyString(typedEmail) || !isNonEmptyString(password)) {
          return null;
        }

        const email = typedEmail.trim().toLowerCase();

        if (!isAttemptAllowed(email, request)) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        // Compare before looking at whether a password is stored: answering
        // sooner for an address without one would reveal it by the time taken.
        const isValid = await compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
        if (!user?.password || !isValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
});
