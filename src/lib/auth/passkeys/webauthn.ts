/**
 * The WebAuthn library behind this site's words: what the browser is asked, and
 * whether what it answers is right (I-61 requirement 3).
 *
 * Identity context, infrastructure, server only. Everything `@simplewebauthn/server`
 * says stays in this file (https://simplewebauthn.dev/docs/packages/server, read
 * 2026-12-27, version 14.2). The library does no I/O here: no attestation is
 * asked, so it never looks up a maker's certificate.
 *
 * What it checks of an answer: its type, the challenge, the origin, the relying
 * party, the signature, and that the player was there **and** unlocked the
 * authenticator (`requireUserVerification`, requirement 3.3).
 *
 * @module auth/passkeys/webauthn
 */
import "server-only";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/server";
import { z } from "zod";
import { CHALLENGE_LASTS_MS } from "./challenge";
import type {
  CredentialHandle,
  NewCredential,
  PasskeyOwner,
  PasskeyRecord,
} from "./passkey-store";
import type { RelyingParty } from "./relying-party";

/** What the browser is asked to make a passkey with. */
export type CreationOptions = PublicKeyCredentialCreationOptionsJSON;
/** What the browser is asked to sign with. */
export type RequestOptions = PublicKeyCredentialRequestOptionsJSON;

/** The name a password manager may show next to the domain. */
const SITE_NAME = "MagicAIBuilder";

/** How a browser reaches a credential (https://www.w3.org/TR/webauthn-3/#enum-transport, read 2026-12-27). */
const transport = z.enum([
  "ble",
  "cable",
  "hybrid",
  "internal",
  "nfc",
  "smart-card",
  "usb",
]);
/** What it says that is not one of those is left out: the list only guides the browser. */
const transports = z
  .array(z.unknown())
  .optional()
  .transform((said) =>
    (said ?? []).flatMap((one) => transport.safeParse(one).data ?? [])
  );

const credential = {
  id: z.string().min(1).max(1_400),
  rawId: z.string(),
  type: z.literal("public-key"),
  // Asked for no extension: what the browser adds is not read.
  clientExtensionResults: z.unknown().transform(() => ({})),
};

const registrationSchema = z.object({
  ...credential,
  response: z.object({
    clientDataJSON: z.string(),
    attestationObject: z.string(),
    transports,
  }),
});

const assertionSchema = z.object({
  ...credential,
  response: z.object({
    clientDataJSON: z.string(),
    authenticatorData: z.string(),
    signature: z.string(),
    userHandle: z.string().optional(),
  }),
});

/** An answer to a sign-in or a proof, in shape and not checked yet. */
export type Assertion = z.infer<typeof assertionSchema>;

/** @returns the answer, or null when it does not have the shape of one */
export function assertionIn(answer: unknown): Assertion | null {
  return assertionSchema.safeParse(answer).data ?? null;
}

const challengeHolder = z.object({
  response: z.object({ clientDataJSON: z.string() }),
});
const clientData = z.object({ challenge: z.string().min(1).max(256) });

/**
 * Reads the challenge an answer was made for, before anything of it is checked:
 * the challenge is spent whatever comes next.
 *
 * @returns null when the answer names none
 */
export function challengeIn(answer: unknown): string | null {
  const parsed = challengeHolder.safeParse(answer);
  if (!parsed.success) return null;
  const { clientDataJSON } = parsed.data.response;
  try {
    const said: unknown = JSON.parse(
      Buffer.from(clientDataJSON, "base64url").toString("utf8")
    );
    return clientData.safeParse(said).data?.challenge ?? null;
  } catch {
    return null;
  }
}

/** The name an authenticator files an account's passkeys under: its id, which says nothing of the player. */
function userHandleOf(userId: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(userId);
}

const allowed = ({ credentialId, transports: known }: CredentialHandle) => ({
  id: credentialId,
  transports: [...known],
});

/**
 * Asks for a new passkey that the sign-in page can offer without an address
 * (`residentKey`), on an authenticator the account has none on yet.
 */
export function creationOptions(
  party: RelyingParty,
  account: Pick<PasskeyOwner, "id" | "email" | "name">,
  known: readonly CredentialHandle[]
): Promise<CreationOptions> {
  return generateRegistrationOptions({
    rpName: SITE_NAME,
    rpID: party.id,
    userID: userHandleOf(account.id),
    userName: account.email,
    // Never empty: Chrome before 128 fails on a phone's QR code without it.
    userDisplayName: account.name || account.email,
    attestationType: "none",
    excludeCredentials: known.map(allowed),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    timeout: CHALLENGE_LASTS_MS,
  });
}

/**
 * Asks for a signature.
 *
 * @param known - the credentials that may give it; none lets the player choose
 *   among theirs, and tells the page nothing of who has an account
 */
export function requestOptions(
  party: RelyingParty,
  known: readonly CredentialHandle[] = []
): Promise<RequestOptions> {
  return generateAuthenticationOptions({
    rpID: party.id,
    allowCredentials: known.map(allowed),
    userVerification: "required",
    timeout: CHALLENGE_LASTS_MS,
  });
}

/** @returns the passkey the browser made, or null when its answer is not right */
export async function verifiedCredential(
  party: RelyingParty,
  challenge: string,
  answer: unknown
): Promise<NewCredential | null> {
  const parsed = registrationSchema.safeParse(answer);
  if (!parsed.success) return null;
  // The library throws on any check that fails, and says no more than that.
  const checked = await verifyRegistrationResponse({
    response: parsed.data,
    expectedChallenge: challenge,
    expectedOrigin: party.origin,
    expectedRPID: party.id,
    requireUserVerification: true,
  }).catch(() => null);
  if (!checked?.verified) return null;
  const { credential: made, credentialBackedUp } = checked.registrationInfo;
  return {
    credentialId: made.id,
    publicKey: new Uint8Array(made.publicKey),
    counter: made.counter,
    transports: parsed.data.response.transports,
    backedUp: credentialBackedUp,
  };
}

/** What a right signature says. */
export interface VerifiedUse {
  readonly counter: number;
  readonly backedUp: boolean;
}

/** An answer, and the challenge it must have signed. */
export interface SentAssertion {
  readonly challenge: string;
  readonly assertion: Assertion;
}

/**
 * Checks a signature against the passkey it names.
 *
 * It does not compare the signature counter: the store does, in the statement
 * that notes the use, so that two uses at once cannot both pass.
 *
 * @returns null when it is not right
 */
export async function verifiedUse(
  party: RelyingParty,
  { challenge, assertion }: SentAssertion,
  passkey: PasskeyRecord
): Promise<VerifiedUse | null> {
  const checked = await verifyAuthenticationResponse({
    response: assertion,
    expectedChallenge: challenge,
    expectedOrigin: party.origin,
    expectedRPID: party.id,
    credential: {
      id: passkey.credentialId,
      publicKey: passkey.publicKey,
      counter: 0,
    },
    requireUserVerification: true,
  }).catch(() => null);
  if (!checked?.verified) return null;
  const { newCounter, credentialBackedUp } = checked.authenticationInfo;
  return { counter: newCounter, backedUp: credentialBackedUp };
}

/** Whether the authenticator filed the passkey under this account. */
export function isFiledUnder(assertion: Assertion, userId: string): boolean {
  const handle = Buffer.from(userHandleOf(userId)).toString("base64url");
  return assertion.response.userHandle === handle;
}
