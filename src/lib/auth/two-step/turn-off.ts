/**
 * Turns two-step sign-in off, for a player who gives a code or one of their
 * passkeys for it (I-61 requirement 4.5).
 *
 * Identity context, application. A recent proof is not enough by itself: a
 * browser left open for a minute must not be able to undo the protection. A
 * passkey is enough, since it checks its owner. A code comes with a recent
 * proof, or with the password in the same request, so that one code does.
 *
 * @module auth/two-step/turn-off
 */
import {
  ownershipRefusal,
  type OwnershipPorts,
  type OwnershipRefusal,
} from "@/lib/auth/reauthentication/prove-ownership";
import type { CredentialsStore } from "@/lib/auth/reauthentication/credentials-store";
import { isRecentProof } from "@/lib/auth/recent-proof";
import type { SessionKey } from "@/lib/auth/session-registry/session-store";
import type { Change, TwoStepStore } from "./two-step-store";

/** What the use case needs from the outside. */
export interface TurnOffPorts extends OwnershipPorts {
  readonly twoStep: Pick<TwoStepStore, "turnOff">;
  readonly credentials: CredentialsStore;
  /** Whether an answer of the browser is one of the holder's passkeys. */
  readonly passkeyProves: (
    holder: SessionKey,
    answer: unknown
  ) => Promise<boolean>;
}

/** What the player shows. */
export type TurnOffProof =
  | { readonly kind: "passkey"; readonly answer: unknown }
  | {
      readonly kind: "code";
      readonly code: string;
      readonly password?: string;
    };

/** Who turns it off, and with what. */
export interface TurnOffRequest extends SessionKey, Pick<Change, "place"> {
  readonly proof: TurnOffProof;
  /** When the owner last proved to be there in this session. */
  readonly provenAt?: number;
  readonly endOtherSessions: boolean;
}

/** What came of it. Only `off` changed anything. */
export type TurnOffOutcome =
  | { readonly status: "off"; readonly ended: number }
  /** It was off already. */
  | { readonly status: "not-on" }
  | { readonly status: "passkey-refused" }
  | OwnershipRefusal;

async function refusalOf(
  ports: TurnOffPorts,
  { userId, sid, proof, provenAt }: TurnOffRequest
): Promise<OwnershipRefusal | { readonly status: "passkey-refused" } | null> {
  if (proof.kind === "passkey") {
    return (await ports.passkeyProves({ userId, sid }, proof.answer))
      ? null
      : { status: "passkey-refused" };
  }
  const credentials = await ports.credentials.credentialsOf(userId);
  // Deleted since the session was checked: a new sign-in says so.
  if (credentials === null) return { status: "sign-in-again" };
  const { code, password } = proof;
  return isRecentProof(provenAt, ports.now())
    ? ports.codeRefusal({ userId, email: credentials.email, code })
    : ownershipRefusal(ports, credentials, { userId, password, code });
}

/** @throws when a store fails; two-step then stays on */
export async function turnOffTwoStep(
  ports: TurnOffPorts,
  request: TurnOffRequest
): Promise<TurnOffOutcome> {
  const refusal = await refusalOf(ports, request);
  if (refusal) return refusal;
  const { userId, sid, endOtherSessions, place } = request;
  const off = await ports.twoStep.turnOff({
    userId,
    sid,
    endOtherSessions,
    place,
    at: new Date(ports.now()),
  });
  return off === null
    ? { status: "not-on" }
    : { status: "off", ended: off.ended };
}
