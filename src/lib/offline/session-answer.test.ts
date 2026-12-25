// @vitest-environment node
/**
 * What the site says about the session (I-19 slice 4). Only its own plain
 * answer counts: a lost connection or a shop's sign-in page says nothing.
 */
import { describe, expect, it } from "vitest";
import { readSessionAnswer } from "./session-answer";

const answerWith = (response: () => Response | Promise<Response>) =>
  readSessionAnswer(async () => response());

const EXPIRES = "2026-12-27T18:00:00.000Z";

describe("readSessionAnswer", () => {
  it("reads who is signed in, and until when", async () => {
    expect(
      await answerWith(() =>
        Response.json({ user: { id: "player-a" }, expires: EXPIRES })
      )
    ).toEqual({
      kind: "signedIn",
      accountId: "player-a",
      expiresAt: Date.parse(EXPIRES),
    });
  });

  it("reads that nobody is signed in", async () => {
    expect(await answerWith(() => Response.json(null))).toEqual({
      kind: "signedOut",
    });
  });

  it.each([
    ["the connection is lost", () => Promise.reject(new TypeError("offline"))],
    ["the server fails", () => Response.json(null, { status: 500 })],
    ["a shop's sign-in page answers", () => new Response("<html></html>")],
    ["the answer names no account", () => Response.json({ expires: EXPIRES })],
    [
      "the account has no id",
      () => Response.json({ user: { id: 1 }, expires: EXPIRES }),
    ],
    [
      "the end date cannot be read",
      () => Response.json({ user: { id: "player-a" }, expires: "soon" }),
    ],
    [
      "the end date is missing",
      () => Response.json({ user: { id: "player-a" } }),
    ],
    ["the answer is empty", () => Response.json({})],
  ])("says nothing when %s", async (_when, response) => {
    expect(await answerWith(response)).toEqual({ kind: "unknown" });
  });

  it("asks the site afresh, and gives up on a request that never ends", async () => {
    const asked: [RequestInfo | URL, RequestInit | undefined][] = [];
    const answer = await readSessionAnswer(
      (input, init) => {
        asked.push([input, init]);
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        });
      },
      { deadlineMs: 5 }
    );

    expect(answer).toEqual({ kind: "unknown" });
    expect(asked[0]?.[0]).toBe("/api/auth/session");
    expect(asked[0]?.[1]).toMatchObject({ cache: "no-store" });
  });
});
