/**
 * Lets a spec put a password on the list of leaked ones, through the stand-in
 * of the E2E stack (`pwned-passwords-stand-in.ts`).
 *
 * @module e2e/leaked-password
 */
import { createHash } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";

/** Where the stand-in is; undefined outside the Docker stack. */
export const LEAK_STAND_IN = process.env.PWNED_PASSWORDS_API_BASE_URL;

/** From now on, the site is told that this password leaked. */
export async function leakPassword(
  request: APIRequestContext,
  password: string
): Promise<void> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const answer = await request.put(`${LEAK_STAND_IN}/leaked/${hash}`);
  expect(answer.status()).toBe(204);
}
