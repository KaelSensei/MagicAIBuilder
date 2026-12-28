/**
 * An authenticator in software, so that tests run the real WebAuthn library on
 * real signatures. Tests only.
 *
 * It makes ES256 passkeys without attestation, as phones and password managers
 * do, and lets a test lie about each part of an answer.
 *
 * @module auth/passkeys/testing/soft-authenticator
 */
import {
  createHash,
  generateKeyPairSync,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto";
import type {
  CreationOptions,
  RequestOptions,
} from "@/lib/auth/passkeys/webauthn";

/** What an answer says, right unless a test changes it. */
export interface Lies {
  readonly origin?: string;
  readonly rpId?: string;
  readonly challenge?: string;
  /** Whether the player unlocked the authenticator. */
  readonly userVerified?: boolean;
  readonly counter?: number;
  readonly backedUp?: boolean;
  readonly userHandle?: string;
  /** Signs with another key than the one registered. */
  readonly forged?: boolean;
}

const FLAG = {
  userPresent: 0x01,
  userVerified: 0x04,
  backupEligible: 0x08,
  backedUp: 0x10,
  hasCredential: 0x40,
} as const;

const sha256 = (data: string | Buffer) =>
  createHash("sha256").update(data).digest();
const newKey = () => generateKeyPairSync("ec", { namedCurve: "P-256" });
const text = (value: string) =>
  Buffer.concat([Buffer.from([0x60 + value.length]), Buffer.from(value)]);

/** The public key as COSE writes it: {1: 2, 3: -7, -1: 1, -2: x, -3: y}. */
function coseOf(publicKey: KeyObject): Buffer {
  const { x = "", y = "" } = publicKey.export({ format: "jwk" });
  return Buffer.concat([
    Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]),
    Buffer.from(x, "base64url"),
    Buffer.from([0x22, 0x58, 0x20]),
    Buffer.from(y, "base64url"),
  ]);
}

/** The attestation object without attestation, in CBOR. `authData` takes 24 to 255 bytes. */
function withoutAttestation(authData: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from([0xa3]),
    text("fmt"),
    text("none"),
    text("attStmt"),
    Buffer.from([0xa0]),
    text("authData"),
    Buffer.from([0x58, authData.length]),
    authData,
  ]);
}

function clientData(type: string, challenge: string, origin: string): Buffer {
  return Buffer.from(
    JSON.stringify({ type, challenge, origin, crossOrigin: false })
  );
}

function authenticatorData(
  rpId: string,
  { counter = 0, userVerified = true, backedUp = true }: Lies,
  credential?: Buffer
): Buffer {
  const flags =
    FLAG.userPresent |
    FLAG.backupEligible |
    (userVerified ? FLAG.userVerified : 0) |
    (backedUp ? FLAG.backedUp : 0) |
    (credential ? FLAG.hasCredential : 0);
  const count = Buffer.alloc(4);
  count.writeUInt32BE(counter);
  return Buffer.concat([
    sha256(rpId),
    Buffer.from([flags]),
    count,
    credential ?? Buffer.alloc(0),
  ]);
}

/** Builds an authenticator that holds one passkey, once it was asked to make it. */
export function softAuthenticator(origin = "http://localhost:3000") {
  const { publicKey, privateKey } = newKey();
  const id = randomBytes(16);
  let filedUnder = "";

  const answer = (response: Readonly<Record<string, unknown>>) => ({
    id: id.toString("base64url"),
    rawId: id.toString("base64url"),
    type: "public-key" as const,
    clientExtensionResults: {},
    authenticatorAttachment: "platform",
    response,
  });

  return {
    /** The credential's id, as the server stores it. */
    credentialId: id.toString("base64url"),
    /** What `navigator.credentials.create` answers. */
    create: (options: CreationOptions, lies: Lies = {}) => {
      filedUnder = options.user.id;
      const credential = Buffer.concat([
        Buffer.alloc(16),
        Buffer.from([0, id.length]),
        id,
        coseOf(publicKey),
      ]);
      const rpId = lies.rpId ?? options.rp.id ?? "";
      return answer({
        clientDataJSON: clientData(
          "webauthn.create",
          lies.challenge ?? options.challenge,
          lies.origin ?? origin
        ).toString("base64url"),
        attestationObject: withoutAttestation(
          authenticatorData(rpId, lies, credential)
        ).toString("base64url"),
        transports: ["internal", "hybrid", "from-the-future"],
      });
    },
    /** What `navigator.credentials.get` answers. */
    get: (options: RequestOptions, lies: Lies = {}) => {
      const said = clientData(
        "webauthn.get",
        lies.challenge ?? options.challenge,
        lies.origin ?? origin
      );
      const data = authenticatorData(lies.rpId ?? options.rpId ?? "", lies);
      const key = lies.forged ? newKey().privateKey : privateKey;
      return answer({
        clientDataJSON: said.toString("base64url"),
        authenticatorData: data.toString("base64url"),
        signature: sign(
          "sha256",
          Buffer.concat([data, sha256(said)]),
          key
        ).toString("base64url"),
        userHandle: lies.userHandle ?? filedUnder,
      });
    },
  };
}

/** An authenticator, and the passkey it holds. */
export type SoftAuthenticator = ReturnType<typeof softAuthenticator>;
