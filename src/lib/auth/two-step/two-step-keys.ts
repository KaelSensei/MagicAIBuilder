/**
 * Reads the keys that close the secrets of authenticator apps from the server's
 * environment (I-61 requirement 4.2).
 *
 * Identity context. Pure: the caller gives the environment and the log. How to
 * make a key, what losing it means and how to change it:
 * docs/security/security.md, "Two-step sign-in".
 *
 * @module auth/two-step/two-step-keys
 */
import { secretKeyFrom, type SecretKey, type SecretKeys } from "./secret-box";

/** The variable that holds the key: 32 random bytes in base64. */
export const KEY_VARIABLE = "TWO_STEP_KEY";
/** The variable that holds the key before it, while secrets closed with it remain. */
export const PREVIOUS_KEY_VARIABLE = "TWO_STEP_KEY_PREVIOUS";

/**
 * @param env - the variables; one that is empty counts as absent
 * @param onMalformed - told the name of a variable that holds no key, never what
 *   it holds
 * @returns null without a current key: two-step is then not offered, and the
 *   codes of an app cannot be checked
 */
export function twoStepKeysFrom(
  env: Readonly<Record<string, string | undefined>>,
  onMalformed: (variable: string) => void
): SecretKeys | null {
  const read = (variable: string): SecretKey | null => {
    const text = env[variable]?.trim();
    if (!text) return null;
    const key = secretKeyFrom(text);
    if (key === null) onMalformed(variable);
    return key;
  };
  const current = read(KEY_VARIABLE);
  const previous = read(PREVIOUS_KEY_VARIABLE);
  return current && { current, previous };
}
