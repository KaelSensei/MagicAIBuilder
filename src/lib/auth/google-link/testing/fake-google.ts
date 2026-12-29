/**
 * A stand-in for the two Google endpoints Auth.js calls from the server, for
 * tests that drive the real `/api/auth` route. Tests only.
 *
 * @module auth/google-link/testing/fake-google
 */

const ISSUER = "https://accounts.google.com";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

/** The client the tests configure. */
export const TEST_GOOGLE_CLIENT = "test-google-client";

/** The tokens each sign-in gets, which the site must not keep. */
export const TEST_GOOGLE_TOKENS = {
  access_token: "google-access-token",
  refresh_token: "google-refresh-token",
} as const;

/** The person who is signed in to Google, as its ID token tells. */
export interface GooglePerson {
  readonly sub: string;
  readonly email: string;
  readonly name: string;
  /** Whether Google has verified the address. True when left out. */
  readonly email_verified?: boolean;
}

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** An ID token shaped like Google's; the code flow does not verify its signature. */
function idTokenFor(person: GooglePerson): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: ISSUER,
    aud: TEST_GOOGLE_CLIENT,
    email_verified: true,
    ...person,
    iat: now,
    exp: now + 3600,
  };
  return `${base64url({ alg: "RS256", typ: "JWT", kid: "test" })}.${base64url(claims)}.c2ln`;
}

/** Google, and whoever is signed in to it. */
export interface FakeGoogle {
  /** Changes who answers the next sign-ins. */
  readonly signIn: (person: GooglePerson) => void;
  /** To put in place of the global `fetch`. */
  readonly fetch: typeof fetch;
}

/** Builds a Google nobody is signed in to. */
export function fakeGoogle(): FakeGoogle {
  let current: GooglePerson | null = null;
  return {
    signIn: (person) => {
      current = person;
    },
    fetch: async (input) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === `${ISSUER}/.well-known/openid-configuration`) {
        return Response.json({
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/o/oauth2/v2/auth`,
          token_endpoint: TOKEN_ENDPOINT,
          userinfo_endpoint: "https://openidconnect.googleapis.com/v1/userinfo",
          jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
          id_token_signing_alg_values_supported: ["RS256"],
        });
      }
      if (url === TOKEN_ENDPOINT && current !== null) {
        return Response.json({
          ...TEST_GOOGLE_TOKENS,
          token_type: "Bearer",
          expires_in: 3600,
          scope: "openid email profile",
          id_token: idTokenFor(current),
        });
      }
      throw new Error(`Unexpected fetch to ${url}`);
    },
  };
}
