/**
 * What `POST /api/user/google/link` answers before the browser leaves, on
 * in-memory stores. The round trip itself is in
 * `api/auth/[...nextauth]/google-link.test.ts`.
 */
import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import {
  inMemoryChallengeStore,
  type InMemoryChallengeStore,
} from "@/lib/auth/passkeys/testing/in-memory-challenge-store";
import { aSessionAccount } from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { linkGoogleHandler, type LinkGooglePorts } from "./link-handler";

const PAGE = "https://accounts.google.com/o/oauth2/v2/auth?state=a-state";
const NOW = new Date();

let challenges: InMemoryChallengeStore;
/** How often Google's page was prepared. */
let prepared: number;

beforeEach(() => {
  challenges = inMemoryChallengeStore();
  prepared = 0;
});

function ask(over: Partial<LinkGooglePorts> = {}): Promise<Response> {
  return linkGoogleHandler({
    requireAuth: async () => ({
      session: {
        user: aSessionAccount("ada"),
        sid: "here",
        provenAt: NOW.getTime(),
      },
    }),
    proof: {
      credentialsOf: async () => ({ email: "", passwordHash: "a hash" }),
      hasPasskey: async () => false,
    },
    admit: async () => ({ allowed: true }),
    prepareGoogle: async () => {
      prepared += 1;
      return PAGE;
    },
    challenges,
    now: () => NOW,
    ...over,
  })();
}

describe("POST /api/user/google/link", () => {
  it("gives Google's page, and keeps no copy of the state it carries", async () => {
    const response = await ask();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: PAGE });
    expect(challenges.waiting()).toMatchObject([
      { kind: "google-link", userId: "ada", sid: "here" },
    ]);
    expect(JSON.stringify(challenges.waiting())).not.toContain("a-state");
  });

  it("refuses without preparing anything", async () => {
    const guest = NextResponse.json({}, { status: 401 });
    const user = aSessionAccount("ada");
    const refusals = [
      await ask({ requireAuth: async () => ({ error: guest }) }),
      // The test bypass has no session to bind the link to.
      await ask({ requireAuth: async () => ({ session: { user } }) }),
      await ask({
        requireAuth: async () => ({ session: { user, sid: "here" } }),
      }),
      await ask({
        admit: async () => ({ allowed: false, retryAfterMs: 60_000 }),
      }),
    ];

    expect(refusals.map(({ status }) => status)).toEqual([401, 403, 403, 429]);
    expect(prepared).toBe(0);
    expect(challenges.waiting()).toEqual([]);
  });

  it("answers 503 when Google's page could not be prepared, or not kept", async () => {
    const error = "http://localhost:3000/auth/signin?error=Configuration";
    const noTable = { ...challenges, issue: async () => false };

    const answers = [
      await ask({ prepareGoogle: async () => error }),
      await ask({ prepareGoogle: async () => "not an address" }),
      await ask({ challenges: noTable }),
    ];

    expect(answers.map(({ status }) => status)).toEqual([503, 503, 503]);
    expect(challenges.waiting()).toEqual([]);
  });

  it("answers 500 when Google does not answer", async () => {
    const response = await ask({
      prepareGoogle: async () => {
        throw new Error("Google is down");
      },
    });

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("Google is down");
  });
});
