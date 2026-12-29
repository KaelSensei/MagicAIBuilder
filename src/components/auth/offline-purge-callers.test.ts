/**
 * Every way in or out of an account deletes the saved deck first (I-19
 * requirement 3.1). This reads the source, so a new sign-in or sign-out cannot
 * forget it; `UserMenu.test.tsx` and `AuthCallbackUrl.test.tsx` pin that the
 * deletion ends before the session changes.
 */
import { expect, it } from "vitest";
import { readShippedSources } from "@/test/shipped-sources";

it("no file changes the session without that deletion", () => {
  const changers = readShippedSources().filter(({ source }) =>
    /import\s*\{[^}]*\bsign(?:In|Out)\b[^}]*\}\s*from\s*"next-auth\/react"/.test(
      source
    )
  );

  expect(changers.map(({ path }) => path)).toEqual([
    "src/components/auth/LeakedPasswordChange.tsx",
    "src/components/auth/SignInForm.tsx",
    "src/components/auth/SignUpForm.tsx",
    "src/components/auth/usePasskeySignIn.ts",
    "src/components/auth/UserMenu.tsx",
    "src/components/auth/useSecondStep.ts",
    "src/components/settings/reauth/google-proof.ts",
  ]);
  for (const { path, source } of changers) {
    const changes = source.match(/\bsign(?:In|Out)\(/g) ?? [];
    const purges = source.match(/\bafterOfflinePurge\(/g) ?? [];
    expect(purges, path).toHaveLength(changes.length);
  }
});
