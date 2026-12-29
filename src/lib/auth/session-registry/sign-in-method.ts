/**
 * Reads the way a player signed in from the text a row holds.
 *
 * Identity context. Pure.
 *
 * @module auth/session-registry/sign-in-method
 */
import { SIGN_IN_METHODS, type SignInMethod } from "./session-store";

/** @returns null for no method, or one this version of the site does not know */
export function signInMethodIn(stored: string | null): SignInMethod | null {
  return SIGN_IN_METHODS.find((method) => method === stored) ?? null;
}
