/**
 * The Auth.js instance for the Node runtime: `auth`, `signIn`, `signOut` and
 * the `/api/auth/*` route `handlers`.
 *
 * It extends `edge-config.ts`, which the middleware runs, with what the Edge
 * runtime cannot load: the Prisma adapter and the password check of the
 * credentials provider (`password-hash.ts`, whose attempts
 * `password-attempt.ts` limits), the passkey provider, the second step
 * (`two-step/second-step-callbacks.ts`), the session registry and what an answer
 * from Google may do (`google-link/google-callbacks.ts`).
 * It also holds the Google client secret.
 *
 * `auth()` only decodes the cookie. Site code asks
 * `session-registry/current-session.ts`, which also checks the session.
 *
 * @module auth/config
 */
import "server-only";
import type { NextRequest } from "next/server";
import NextAuth, { type Account, type Profile, type User } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db/prisma";
import { edgeAuthConfig } from "./edge-config";
import {
  admitGoogleSignIn,
  afterGoogleSignIn,
} from "./google-link/google-callbacks";
import { admitPasswordAttempt, rememberSignInPlace } from "./password-attempt";
import { leakedPasswords } from "./leaked-passwords/check";
import {
  leakedHashMark,
  liftPasswordChange,
  type LeakedSignInPorts,
} from "./leaked-passwords/leaked-hash";
import { leakedHashMarkOf } from "./leaked-passwords/password-change-due";
import { passkeyPorts } from "./passkeys/passkey-ports";
import { signInWithPasskey } from "./passkeys/sign-in-with-passkey";
import { passwordHasher } from "./password-hash";
import {
  upgradePasswordHash,
  type PasswordUpgradePorts,
} from "./password-upgrade";
import { passwordHashStore } from "./prisma-password-hash-store";
import { credentialsStore } from "./reauthentication/prisma-credentials-store";
import { securityLog } from "./security-log/prisma-security-log";
import {
  endSession,
  registerSignIn,
  renewSession,
} from "./session-registry/register-session";
import { sessionRegistry } from "./session-registry/registry";
import { signInPlaceOf } from "./session-registry/sign-in-place";
import type { SignInMethod } from "./session-registry/session-store";
import { signInMethodIn } from "./session-registry/sign-in-method";
import { sessionOfToken } from "./session-registry/session-token";
import {
  authorizeSecondStep,
  secondStepFor,
} from "./two-step/second-step-callbacks";
import { SECOND_STEP_PROVIDER } from "./two-step/second-step-page";
import { isNonEmptyString } from "@/lib/guards";
import { logger } from "@/lib/logger";

/** What Auth.js gives its `signIn` callback. */
interface SignInParams {
  readonly user: User;
  readonly account?: Account | null;
  readonly profile?: Profile;
}

const passwordUpgrade: PasswordUpgradePorts = {
  hasher: passwordHasher,
  store: passwordHashStore,
  // Only the error's class: its message could quote the query, so a hash.
  onFailure: (error) =>
    logger.warn("A password hash could not be upgraded", "auth/sign-in", {
      error: error instanceof Error ? error.name : "unknown",
    }),
};

const leakedSignIn: LeakedSignInPorts = {
  leakedPasswords,
  log: securityLog,
  now: () => new Date(),
};

const { jwt: issueToken, session: describeSession } = edgeAuthConfig.callbacks;

function signInMethodOf(provider: string | undefined): SignInMethod | null {
  if (provider === "credentials") return "password";
  return signInMethodIn(provider ?? null);
}

/** The place a request signs in from, for the row of one account's session. */
function placeOf(request: Request | undefined) {
  return (userId: string) =>
    signInPlaceOf(
      request,
      userId,
      process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
    );
}

/** The session the cookie names, decoded and not checked: see the module's header. */
export const { auth } = NextAuth({
  ...edgeAuthConfig,
  callbacks: {
    ...edgeAuthConfig.callbacks,
    session: (params) => {
      const session = describeSession(params);
      return {
        ...session,
        registration: sessionOfToken(params.token),
        leakedHashMark: leakedHashMarkOf(params.token),
      };
    },
  },
});

/**
 * No `allowDangerousEmailAccountLinking`: password sign-up does not verify
 * the email, so linking by email would attach a Google identity to a row
 * anyone could have registered first. Auth.js instead refuses with
 * `OAuthAccountNotLinked`, which the sign-in page explains.
 */
const googleProvider = () =>
  Google({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authorization: { params: { prompt: "select_account" } },
    // `state` names the round trip that links Google (`link-google.ts`).
    checks: ["pkce", "state"],
    // What the adapter stores besides Google's id of the person: no token,
    // since nothing here calls Google for them (I-61 requirement 10.2).
    account: () => ({}),
  });

/** Signs in with what `navigator.credentials.get` answered, as JSON (`sign-in-with-passkey.ts`). */
const passkeyProvider = () =>
  Credentials({
    id: "passkey",
    name: "passkey",
    credentials: { assertion: { type: "text" } },
    authorize: (credentials, request) =>
      signInWithPasskey(passkeyPorts, credentials?.assertion, request),
  });

/** Opens the session a first step asked for, once the code is right (`second-step.ts`). */
const secondStepProvider = () =>
  Credentials({
    id: SECOND_STEP_PROVIDER,
    name: SECOND_STEP_PROVIDER,
    credentials: { code: { type: "text" } },
    authorize: (credentials, request) =>
      authorizeSecondStep(credentials?.code, request),
  });

/**
 * Whether a sign-in may open its session, or where the browser goes instead.
 * Auth.js asks before it writes a cookie or a token, whatever the provider: no
 * session starts without passing here.
 */
async function admitSignIn(
  params: SignInParams,
  request: NextRequest | undefined
): Promise<true | string> {
  const verdict = await admitGoogleSignIn(params, request, auth);
  if (verdict !== true) return verdict;

  const secondStep = await secondStepFor(params, request);
  if (secondStep !== null) {
    // Auth.js runs its `signIn` event for the second step, which is not Google's.
    await afterGoogleSignIn(params, request);
    return secondStep;
  }
  const { user, account } = params;
  if (account?.provider === "credentials" && user.email && request) {
    await rememberSignInPlace(user.email.toLowerCase(), request);
  }
  return true;
}

export const { handlers, signIn, signOut } = NextAuth((request) => ({
  ...edgeAuthConfig,
  callbacks: {
    ...edgeAuthConfig.callbacks,
    signIn: (params) => admitSignIn(params, request),
    jwt: async (params) => {
      const token = issueToken(params);
      if (params.user) {
        await registerSignIn(sessionRegistry, token, {
          method:
            params.user.firstStep ?? signInMethodOf(params.account?.provider),
          placeFor: placeOf(request),
        });
        return token;
      }
      const renewed = await renewSession(
        sessionRegistry,
        token,
        placeOf(request)
      );
      return renewed && liftPasswordChange(credentialsStore, renewed);
    },
  },
  events: {
    signIn: (message) => afterGoogleSignIn(message, request),
    signOut: (message) =>
      "token" in message
        ? endSession(sessionRegistry, message.token, placeOf(request))
        : undefined,
  },
  adapter: PrismaAdapter(prisma),
  providers: [
    googleProvider(),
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
        // `PasswordHasher.matches`.
        const storedHash = user?.password ?? null;
        const isValid = await passwordHasher.matches(password, storedHash);
        if (!user || storedHash === null || !isValid) {
          return null;
        }
        const proven = { userId: user.id, password, storedHash };
        const [leakedMark] = await Promise.all([
          leakedHashMark(leakedSignIn, proven),
          attempt.passed(),
        ]);
        // A hash that has to go is not renewed: the limit would end with it.
        if (leakedMark === undefined) {
          await upgradePasswordHash(passwordUpgrade, proven);
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          leakedHashMark: leakedMark,
        };
      },
    }),
    passkeyProvider(),
    secondStepProvider(),
  ],
}));
