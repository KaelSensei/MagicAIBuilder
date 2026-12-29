/**
 * The adapter of Have I Been Pwned's "Pwned Passwords" range API
 * (https://haveibeenpwned.com/API/v3#PwnedPasswords, read 2026-12-27).
 *
 * Identity context, infrastructure, server only. What leaves the server is the
 * first five characters of the password's SHA-1 hash, which hundreds of leaked
 * passwords share, and the product's name. The service answers with the end of
 * every leaked hash that starts so, and the comparison is made here.
 *
 * What the documentation says, and what follows from it:
 *
 * - No key, no subscription, and no licence or attribution requirement.
 * - "There is no rate limit". Any answer but 200 is a failure all the same.
 * - Every prefix has a 200 answer, even when the password is not in it.
 * - `Add-Padding: true` adds invented lines with a count of 0, so that the
 *   length of an answer does not tell which prefix was asked for.
 * - A user agent is recommended. It names the product and no contact.
 *
 * @module auth/leaked-passwords/pwned-passwords
 */
import "server-only";
import { createHash } from "node:crypto";
import type { LeakedPasswords } from "./leaked-passwords";

/** The service's own address. */
export const PWNED_PASSWORDS_API = "https://api.pwnedpasswords.com";

/** How long an answer may take, its body included (I-61 requirement 5.3). */
export const PWNED_PASSWORDS_DEADLINE_MS = 2_000;

const PREFIX_LENGTH = 5;
/** The 35 other characters of a SHA-1 hash, then how often it was seen. */
const ANSWER_LINE = /^([0-9A-F]{35}):(\d+)$/i;

/** Where the service is, and how long it may take. */
export interface PwnedPasswordsOptions {
  readonly baseUrl: string;
  readonly deadlineMs: number;
}

/**
 * SHA-1 because the service indexes its passwords by it. It protects nothing
 * here: what the site stores is made by `password-hash.ts`.
 */
function sha1Of(password: string): string {
  return createHash("sha1") // NOSONAR
    .update(password, "utf8")
    .digest("hex")
    .toUpperCase();
}

/**
 * Whether the answer names this hash.
 *
 * @throws when a line is not one of the service's. The page of a proxy or of
 *   an outage would otherwise read as "never leaked".
 */
function names(answer: string, hashEnd: string): boolean {
  let found = false;
  for (const line of answer.trim().split(/\r?\n/)) {
    const [, end, count] = ANSWER_LINE.exec(line) ?? [];
    if (end === undefined) {
      throw new Error("Pwned Passwords answered something else than hashes");
    }
    // A count of 0 marks a line of padding.
    if (end.toUpperCase() === hashEnd && Number(count) > 0) found = true;
  }
  return found;
}

/** @returns the port on the service at `baseUrl` */
export function pwnedPasswords({
  baseUrl,
  deadlineMs,
}: PwnedPasswordsOptions): LeakedPasswords {
  return {
    includes: async (password) => {
      const hash = sha1Of(password);
      const prefix = hash.slice(0, PREFIX_LENGTH);
      const response = await fetch(new URL(`/range/${prefix}`, baseUrl), {
        headers: { "Add-Padding": "true", "User-Agent": "MagicAIBuilder" },
        // Next.js must not keep the prefix in its data cache.
        cache: "no-store",
        // The prefix goes to this host and no other.
        redirect: "error",
        signal: AbortSignal.timeout(deadlineMs),
      });
      if (!response.ok) {
        throw new Error(`Pwned Passwords answered ${response.status}`);
      }
      return names(await response.text(), hash.slice(PREFIX_LENGTH));
    },
  };
}
