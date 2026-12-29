/**
 * What Settings → Security asks the server to link Google, and what its answers
 * mean (I-61 slice 10).
 *
 * Browser only.
 *
 * @module components/settings/security/google-request
 */
import { z } from "zod";
import { proofNeededIn } from "@/components/settings/reauth/reauth-request";
import type { ChangeOutcome } from "./useSecurityChange";

/** Why the browser did not leave for Google. */
export type LinkRefusal =
  /** Too many requests in a quarter of an hour. */
  "wait" | "signed-out" | "failed";

const refused = (why: LinkRefusal) => ({ kind: "refused", why }) as const;

/** Google's own page: the browser is sent nowhere else. */
const GOOGLE = "https://accounts.google.com/";
const answerSchema = z.object({ url: z.string().startsWith(GOOGLE) });

/**
 * Asks for the page of Google where the player chooses the account to link;
 * `done` is its address. Never rejects.
 */
export async function askToLinkGoogle(): Promise<
  ChangeOutcome<string, LinkRefusal>
> {
  const response = await fetch("/api/user/google/link", {
    method: "POST",
  }).catch(() => null);
  if (response === null) return refused("failed");
  if (response.status === 401) return refused("signed-out");
  if (response.status === 429) return refused("wait");
  const proof = await proofNeededIn(response);
  if (proof !== null) return { kind: "proof-needed", proof };
  const body: unknown = await response.json().catch(() => null);
  const answer = answerSchema.safeParse(body);
  return response.ok && answer.success
    ? { kind: "done", done: answer.data.url }
    : refused("failed");
}
