/**
 * What Auth.js's `passkey` provider runs: the assertion of the sign-in page in,
 * the account out (I-61 requirements 3.2 and 3.7).
 *
 * Identity context, server only. A `Credentials` provider rather than Auth.js's
 * own passkey one, which is experimental and needs database sessions. No
 * account is ever created here. The session it opens goes through the registry,
 * as any other (`config.ts`).
 *
 * @module auth/passkeys/sign-in-with-passkey
 */
import { rememberSignInPlace } from "@/lib/auth/password-attempt";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { checkPasskey, type PasskeyCheckPorts } from "./check-passkey";
import type { ChangePlace } from "@/lib/auth/password-change/password-change-store";
import type { PasskeyOwner } from "./passkey-store";

/** Far more than an answer needs, the largest post-quantum signatures included. */
const MAX_ASSERTION_CHARACTERS = 16_384;

/** What sign-in needs from the outside. */
export interface PasskeySignInPorts extends PasskeyCheckPorts {
  readonly placeOf: (request: Request, userId: string) => ChangePlace;
}

/**
 * @param assertion - what the page sent: JSON, as text
 * @returns the account, or null for any refusal, all alike
 * @throws when the database does not answer: Auth.js then says that the sign-in
 *   failed, not that the passkey is wrong
 */
export async function signInWithPasskey(
  ports: PasskeySignInPorts,
  assertion: unknown,
  request: Request
): Promise<PasskeyOwner | null> {
  if (typeof assertion !== "string") return null;
  if (assertion.length > MAX_ASSERTION_CHARACTERS) return null;
  const limit = await checkRateLimit("passkey-sign-in", getClientIp(request));
  if (!limit.allowed) return null;

  const owner = await checkPasskey(ports, {
    answer: parsed(assertion),
    purpose: { kind: "passkey-sign-in", holder: null },
    placeOf: (userId) => ports.placeOf(request, userId),
  });
  if (owner === null) return null;
  // Wrong passwords typed by strangers no longer make the owner wait here.
  await rememberSignInPlace(owner.email.toLowerCase(), request);
  return owner;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
