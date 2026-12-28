// @vitest-environment node
/**
 * The one case the real route cannot reach (`google-link.test.ts` has the
 * others): a session cookie that nobody can read by the time Google answers.
 */
import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { admitGoogleSignIn } from "./google-callbacks";

const CALLBACK = "http://localhost:3000/api/auth/callback/google";

it("refuses, rather than take an unreadable session for none", async () => {
  // Without `state`, so that nothing is looked up.
  const request = new NextRequest(CALLBACK, {
    headers: { Cookie: "authjs.session-token=unreadable" },
  });
  const signIn = {
    user: { id: "nobody" },
    account: {
      provider: "google",
      type: "oidc",
      providerAccountId: "google-ada",
    },
  } as const;

  await expect(
    admitGoogleSignIn(signIn, request, async () => null)
  ).rejects.toThrow("cannot be read");
});
