/**
 * The Auth.js instance for the Node runtime: `auth`, `signIn`, `signOut` and
 * the `/api/auth/*` route `handlers`.
 *
 * It extends `edge-config.ts`, which the middleware runs, with what the Edge
 * runtime cannot load: the Prisma adapter and the bcryptjs password check of
 * the credentials provider (`password-attempt.ts`, which also limits the
 * attempts). It also holds the Google client secret.
 *
 * @module auth/config
 */
import "server-only";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db/prisma";
import { edgeAuthConfig } from "./edge-config";
import {
  admitPasswordAttempt,
  passwordMatches,
  rememberSignInNetwork,
} from "./password-attempt";
import { isNonEmptyString } from "@/lib/guards";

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

        const attempt = await admitPasswordAttempt(email, request);
        if (!attempt.allowed) return null;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        // Compare before looking at whether there is an account at all: see
        // `passwordMatches`.
        const isValid = await passwordMatches(password, user?.password ?? null);
        if (!user || !isValid) {
          return null;
        }
        await Promise.all([
          attempt.passed(),
          rememberSignInNetwork(email, request),
        ]);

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
