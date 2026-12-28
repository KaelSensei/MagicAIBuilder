/**
 * The site as a passkey knows it: WebAuthn's relying party (I-61 requirement
 * 3.2). A browser offers a passkey only on the domain it was made for.
 *
 * Identity context. Pure but for the environment: the server checks answers
 * against it, and the browser hides passkeys on any other address. It comes
 * from the configuration, never from a request, whose headers a client writes.
 *
 * | Where                         | Relying party                                    |
 * | ----------------------------- | ------------------------------------------------ |
 * | Production                    | the host of `siteUrl()`                          |
 * | A Vercel preview, staging too | none: its address changes with each deployment   |
 * | Local, tests, E2E             | `NEXT_PUBLIC_BASE_URL`, or `localhost`, port 3000 |
 *
 * **Moving the site to another domain makes every passkey unusable**: they
 * belong to the old one.
 *
 * @module auth/passkeys/relying-party
 */
import { siteUrl } from "@/lib/seo/alternates";

/** What an answer must have been signed for. */
export interface RelyingParty {
  /** The domain, without scheme nor port. */
  readonly id: string;
  /** Scheme, host and port, without a trailing slash. */
  readonly origin: string;
}

const LOCAL_ORIGIN = "http://localhost:3000";

/** @returns null where passkeys are not offered */
export function relyingParty(): RelyingParty | null {
  // Vercel sets it on the server only; the browser compares addresses instead.
  if (process.env.VERCEL_ENV === "preview") return null;
  const address =
    process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_BASE_URL
      ? siteUrl()
      : LOCAL_ORIGIN;
  if (!URL.canParse(address)) return null;
  const { hostname, origin } = new URL(address);
  return { id: hostname, origin };
}
