/**
 * A challenge: the random value a passkey signs, so that an answer made for one
 * sign-in cannot serve for another (I-61 requirement 3.2).
 *
 * Identity context, pure. The value itself comes from the WebAuthn library,
 * which draws 32 random bytes.
 *
 * @module auth/passkeys/challenge
 */
import type { SessionKey } from "@/lib/auth/session-registry/session-store";

/** How long the player has to answer (requirement 3.2). `PasskeySignIn` asks for a new one before that. */
export const CHALLENGE_LASTS_MS = 5 * 60_000;

/** What an answer may be used for. An answer to one kind is refused for any other. */
export const CHALLENGE_KINDS = [
  "passkey-register",
  "passkey-sign-in",
  /** The owner shows that they are there, before a sensitive action. */
  "passkey-proof",
] as const;

/** One of {@link CHALLENGE_KINDS}. */
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

/** What a challenge was sent for, and to whom. */
export type ChallengePurpose =
  | { readonly kind: "passkey-sign-in"; readonly holder: null }
  | {
      readonly kind: "passkey-register" | "passkey-proof";
      /** The account, and the very session, that asked. */
      readonly holder: SessionKey;
    };

/** A challenge as the server keeps it. */
export interface StoredChallenge {
  /** Base64url. */
  readonly challenge: string;
  /** Text, not a {@link ChallengeKind}: another version of the site may know others. */
  readonly kind: string;
  readonly userId: string | null;
  readonly sid: string | null;
  readonly expiresAt: Date;
}

/** @param challenge - the random value, in base64url */
export function challengeFor(
  challenge: string,
  { kind, holder }: ChallengePurpose,
  now: Date
): StoredChallenge {
  return {
    challenge,
    kind,
    userId: holder?.userId ?? null,
    sid: holder?.sid ?? null,
    expiresAt: new Date(now.getTime() + CHALLENGE_LASTS_MS),
  };
}

/** Whether a challenge was sent for this very purpose, and is still in time. */
export function serves(
  stored: StoredChallenge,
  { kind, holder }: ChallengePurpose,
  now: Date
): boolean {
  return (
    stored.kind === kind &&
    stored.userId === (holder?.userId ?? null) &&
    stored.sid === (holder?.sid ?? null) &&
    now < stored.expiresAt
  );
}
