/**
 * What Google says of an address (I-61 requirement 6.4): the only thing here
 * that proves an e-mail address, until the site sends mail of its own.
 *
 * Identity context, pure. Safe on the Edge runtime.
 *
 * @module auth/google-link/google-claim
 */
import type { Profile } from "next-auth";

/**
 * The address Google has verified, in lower case as accounts keep theirs.
 *
 * Google may name an address it has not verified. That one proves nothing, so
 * it is not returned.
 *
 * @param profile - the claims of Google's ID token
 */
export function verifiedAddressIn(profile: Profile | undefined): string | null {
  return profile?.email_verified === true && typeof profile.email === "string"
    ? profile.email.toLowerCase()
    : null;
}
