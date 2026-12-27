/**
 * Reads the way a player signed in from the text a row holds.
 *
 * Identity context. Pure.
 *
 * @module auth/session-registry/sign-in-method
 */
import type { SignInMethod } from "./session-store";

/** @returns null for no method, or one this version of the site does not know */
export function signInMethodIn(stored: string | null): SignInMethod | null {
  return stored === "password" || stored === "google" ? stored : null;
}
