/**
 * The name a counter is stored under outside this process.
 *
 * Shared kernel, server only. A subject can be an IP address or an e-mail, so
 * the table never holds it: it holds an HMAC, which nobody can turn back or
 * check a guess against without the server's secret. A plain hash would not
 * do: there are few enough IPv4 addresses to hash them all.
 *
 * @module rate-limit/counter-id
 */
import "server-only";
import { createHmac } from "node:crypto";
import type { CounterKey } from "./rate-limit-store";

/** Keeps these HMACs apart from any other use of the same secret. */
const PURPOSE = "rate-limit:v1";

/**
 * @param secret - the server's secret; changing it starts every counter again
 * @returns the limit's name in clear, then the HMAC of its subject
 */
export function counterId(
  { scope, subject }: CounterKey,
  secret: string
): string {
  const digest = createHmac("sha256", secret)
    .update(JSON.stringify([PURPOSE, scope, subject]))
    .digest("base64url");
  return `${scope}:${digest}`;
}
