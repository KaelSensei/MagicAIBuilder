/**
 * What Settings → Security asks the server about passkeys, and what its answers
 * mean (I-61 slice 8).
 *
 * Browser only.
 *
 * @module components/settings/security/passkey-request
 */
import { z } from "zod";
import { proofNeededIn } from "@/components/settings/reauth/reauth-request";
import { endedSessionsSchema } from "@/lib/auth/account-security/security-contract";
import {
  createPasskey,
  creationOptionsIn,
} from "@/lib/auth/passkeys/browser-passkeys";
import type { ChangeOutcome } from "./useSecurityChange";

const ENDPOINT = "/api/user/passkeys";

/** Why the passkeys are as they were. */
export type PasskeyRefusal =
  | "last-way-in"
  | "too-many"
  | "already-registered"
  /** Too many requests in a quarter of an hour. */
  | "wait"
  | "gone"
  | "signed-out"
  | "failed";

type Outcome<Done> = ChangeOutcome<Done, PasskeyRefusal>;

const refused = (why: PasskeyRefusal) => ({ kind: "refused", why }) as const;

const conflictSchema = z.object({
  reason: z.enum(["last-way-in", "too-many", "already-registered"]),
});

function send(url: string, method: string, body?: object) {
  return fetch(url, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => null);
}

/** What an answer that did not do it says. */
async function refusalIn(response: Response | null): Promise<Outcome<never>> {
  if (response === null) return refused("failed");
  const proof = await proofNeededIn(response);
  if (proof !== null) return { kind: "proof-needed", proof };
  switch (response.status) {
    case 401:
      return refused("signed-out");
    case 404:
      return refused("gone");
    case 409: {
      const body: unknown = await response.json().catch(() => null);
      return refused(conflictSchema.safeParse(body).data?.reason ?? "failed");
    }
    case 429:
      return refused("wait");
    default:
      return refused("failed");
  }
}

/** Asks the browser for a new passkey and has the server keep it under `name`. Never rejects. */
export async function addPasskey(name: string): Promise<Outcome<string>> {
  const asked = await send(`${ENDPOINT}/options`, "POST");
  if (!asked?.ok) return refusalIn(asked);
  const options = await creationOptionsIn(asked);
  if (options === null) return refused("failed");

  const made = await createPasskey(options);
  switch (made.kind) {
    case "answered": {
      const kept = await send(ENDPOINT, "POST", { answer: made.answer, name });
      return kept?.ok ? { kind: "done", done: name } : refusalIn(kept);
    }
    case "given-up":
      return made;
    case "already-here":
      return refused("already-registered");
    case "failed":
      return refused("failed");
    default: {
      const unhandled: never = made;
      return unhandled;
    }
  }
}

const own = (id: string) => `${ENDPOINT}/${encodeURIComponent(id)}`;

/** Gives a passkey another name. Never rejects. */
export async function renamePasskey(
  id: string,
  name: string
): Promise<Outcome<string>> {
  const response = await send(own(id), "PATCH", { name });
  return response?.ok ? { kind: "done", done: name } : refusalIn(response);
}

/** Takes a passkey away; `done` is how many other sessions ended with it. Never rejects. */
export async function removePasskey(
  id: string,
  endOtherSessions: boolean
): Promise<Outcome<number>> {
  const response = await send(own(id), "DELETE", { endOtherSessions });
  if (!response?.ok) return refusalIn(response);
  const body: unknown = await response.json().catch(() => null);
  const answer = endedSessionsSchema.safeParse(body);
  return answer.success
    ? { kind: "done", done: answer.data.ended }
    : refused("failed");
}
